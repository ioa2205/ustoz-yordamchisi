import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { AiGatewayClient } from '../../src/modules/ai-gateway/ai-gateway.client.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { StubAiGatewayClient } from '../jobs/stub-ai-gateway-client.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import {
  connectSocket,
  emitWithAck,
  issueSocketToken,
  listenWithRealtime,
} from '../realtime/helpers.js'

// The active consent version is `CLASS_SCRIBE_CONSENT_VERSION`, which defaults
// to '2026-01-15' (see backend/src/config/env.schema.ts). The neighbouring
// scribe specs hard-code the same literal, so we mirror that here.
const ACTIVE_CONSENT_VERSION = '2026-01-15'

describe('Class Scribe consent + chunk ordering (e2e)', () => {
  let app: NestFastifyApplication
  let baseUrl: string
  let stub: StubAiGatewayClient
  let prisma: PrismaService

  beforeAll(async () => {
    vi.useRealTimers()
    stub = new StubAiGatewayClient()
    const { createTestApp } = await import('../helpers/create-test-app.js')
    app = await createTestApp({
      configure: (b) => b.overrideProvider(AiGatewayClient).useValue(stub),
    })
    baseUrl = await listenWithRealtime(app)
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await prisma.aiUsageEvent.deleteMany({})
    await purgeAuthState(app)
    stub.reset()
  })

  afterAll(async () => {
    await app.close()
  })

  async function createSession(accessToken: string, consentVersion = ACTIVE_CONSENT_VERSION) {
    stub.enqueue({ kind: 'success', body: { sessionToken: `tok_${Date.now()}` } })
    return supertest(app.getHttpServer())
      .post('/api/v1/scribe/sessions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ consentVersion })
  }

  async function addTeacherConsent(accessToken: string, sessionId: string, studentIds?: string[]) {
    return supertest(app.getHttpServer())
      .post(`/api/v1/scribe/sessions/${sessionId}/consents`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        teacherConsent: true,
        ipAddress: '127.0.0.1',
        userAgent: 'vitest',
        ...(studentIds ? { studentIds } : {}),
      })
  }

  describe('consent version validation', () => {
    it('accepts a session created with the active consent version', async () => {
      const user = await registerAndLogin(app)
      const res = await createSession(user.accessToken, ACTIVE_CONSENT_VERSION)
      expect(res.status).toBe(201)
      expect(res.body.sessionId).toBeTruthy()

      const session = await prisma.classSession.findUniqueOrThrow({
        where: { id: res.body.sessionId },
      })
      expect(session.consentVersion).toBe(ACTIVE_CONSENT_VERSION)
    })

    it('rejects a stale consent version with 409 CONFLICT and echoes expected/received', async () => {
      const user = await registerAndLogin(app)
      // No transcription-start step is consumed because the version guard runs first.
      const res = await supertest(app.getHttpServer())
        .post('/api/v1/scribe/sessions')
        .set('Authorization', `Bearer ${user.accessToken}`)
        .send({ consentVersion: '1999-01-01' })

      expect(res.status).toBe(409)
      expect(res.body.error.code).toBe('CONFLICT')
      expect(res.body.error.details).toMatchObject({
        expected: ACTIVE_CONSENT_VERSION,
        received: '1999-01-01',
      })

      const count = await prisma.classSession.count({ where: { teacherId: user.userId } })
      expect(count).toBe(0)
    })
  })

  describe('student consent revocation -> redaction', () => {
    it('marks every session chunk needsRedaction + excludedFromSummary and logs the revocation', async () => {
      const user = await registerAndLogin(app)
      const student = await prisma.student.create({
        data: { createdById: user.userId, fullName: 'Redaction Student' },
      })

      const create = await createSession(user.accessToken)
      const sessionId = create.body.sessionId as string

      const consentRes = await addTeacherConsent(user.accessToken, sessionId, [student.id])
      expect(consentRes.status).toBe(201)
      const studentConsent = (consentRes.body as Array<{ id: string; studentId: string | null }>).find(
        (row) => row.studentId === student.id,
      )
      expect(studentConsent).toBeTruthy()

      // Seed two chunks directly; both should be flagged after revocation.
      await prisma.transcriptChunk.createMany({
        data: [
          { sessionId, sequence: 0, startMs: 0, endMs: 1000, text: 'one', isFinal: true },
          { sessionId, sequence: 1, startMs: 1000, endMs: 2000, text: 'two', isFinal: true },
        ],
      })

      const revoke = await supertest(app.getHttpServer())
        .delete(`/api/v1/scribe/sessions/${sessionId}/consents/${studentConsent!.id}`)
        .set('Authorization', `Bearer ${user.accessToken}`)
      expect(revoke.status).toBe(204)

      const revoked = await prisma.classSessionConsent.findUniqueOrThrow({
        where: { id: studentConsent!.id },
      })
      expect(revoked.revokedAt).toBeTruthy()

      const chunks = await prisma.transcriptChunk.findMany({
        where: { sessionId },
        orderBy: { sequence: 'asc' },
      })
      expect(chunks).toHaveLength(2)
      expect(chunks.every((c) => c.needsRedaction)).toBe(true)
      expect(chunks.every((c) => c.excludedFromSummary)).toBe(true)

      const log = await prisma.activityLog.findFirst({
        where: { action: 'class_scribe.consent_revoked', targetId: student.id },
      })
      expect(log).toBeTruthy()
      expect(log?.targetType).toBe('Student')
      expect(log?.details).toMatchObject({ sessionId })
    })

    it('revoking teacher consent does NOT trigger chunk redaction', async () => {
      const user = await registerAndLogin(app)
      const create = await createSession(user.accessToken)
      const sessionId = create.body.sessionId as string

      const consentRes = await addTeacherConsent(user.accessToken, sessionId)
      const teacherConsent = (consentRes.body as Array<{ id: string; studentId: string | null }>).find(
        (row) => row.studentId === null,
      )
      expect(teacherConsent).toBeTruthy()

      await prisma.transcriptChunk.create({
        data: { sessionId, sequence: 0, startMs: 0, endMs: 1000, text: 'kept', isFinal: true },
      })

      // ActivityLog rows are NOT cleaned by `purgeAuthState` (actorId is
      // SetNull, and the redaction log carries no actorId), so a sibling test's
      // log could leak into a bare action query. Snapshot the count and assert
      // revoking teacher consent adds none.
      const logsBefore = await prisma.activityLog.count({
        where: { action: 'class_scribe.consent_revoked' },
      })

      const revoke = await supertest(app.getHttpServer())
        .delete(`/api/v1/scribe/sessions/${sessionId}/consents/${teacherConsent!.id}`)
        .set('Authorization', `Bearer ${user.accessToken}`)
      expect(revoke.status).toBe(204)

      const chunk = await prisma.transcriptChunk.findFirstOrThrow({ where: { sessionId } })
      expect(chunk.needsRedaction).toBe(false)
      expect(chunk.excludedFromSummary).toBe(false)
      const logsAfter = await prisma.activityLog.count({
        where: { action: 'class_scribe.consent_revoked' },
      })
      expect(logsAfter).toBe(logsBefore)
    })

    it('revoking a consent that belongs to another session yields 404', async () => {
      const user = await registerAndLogin(app)
      const create = await createSession(user.accessToken)
      const sessionId = create.body.sessionId as string
      await addTeacherConsent(user.accessToken, sessionId)

      const res = await supertest(app.getHttpServer())
        .delete(`/api/v1/scribe/sessions/${sessionId}/consents/does-not-exist`)
        .set('Authorization', `Bearer ${user.accessToken}`)
      expect(res.status).toBe(404)
      expect(res.body.error.code).toBe('NOT_FOUND')
    })

    it('another teacher cannot revoke consent on a session they do not own (404)', async () => {
      const owner = await registerAndLogin(app)
      const create = await createSession(owner.accessToken)
      const sessionId = create.body.sessionId as string
      const consentRes = await addTeacherConsent(owner.accessToken, sessionId)
      const consentId = (consentRes.body as Array<{ id: string }>)[0]!.id

      const intruder = await registerAndLogin(app)
      const res = await supertest(app.getHttpServer())
        .delete(`/api/v1/scribe/sessions/${sessionId}/consents/${consentId}`)
        .set('Authorization', `Bearer ${intruder.accessToken}`)
      expect(res.status).toBe(404)

      // Ownership check ran before the consent lookup: the row is untouched.
      const consent = await prisma.classSessionConsent.findUniqueOrThrow({ where: { id: consentId } })
      expect(consent.revokedAt).toBeNull()
    })
  })

  describe('chunk ordering tolerance', () => {
    it('handles out-of-order sequences, a gap, and a duplicate sequence', async () => {
      const user = await registerAndLogin(app)
      const create = await createSession(user.accessToken)
      const sessionId = create.body.sessionId as string
      await addTeacherConsent(user.accessToken, sessionId)

      // Send order: 2, 0, 1, 4 (gap at 3), then 1 again (duplicate -> upsert).
      // Each audioChunk consumes exactly one transcribe step in send order, so
      // we key the stub text off the sequence we are about to send.
      const sendOrder = [
        { sequence: 2, text: 'seq-2' },
        { sequence: 0, text: 'seq-0' },
        { sequence: 1, text: 'seq-1' },
        { sequence: 4, text: 'seq-4' },
        { sequence: 1, text: 'seq-1-updated' },
      ]
      for (const item of sendOrder) {
        stub.enqueue({
          kind: 'success',
          body: {
            text: item.text,
            isFinal: true,
            startMs: item.sequence * 1000,
            endMs: item.sequence * 1000 + 900,
            speakerLabel: 'unknown',
          },
        })
      }

      const token = await issueSocketToken(app, user.accessToken)
      const socket = connectSocket(baseUrl, token, '/scribe')
      try {
        const join = await emitWithAck<{ ok: boolean }>(socket, 'joinSession', { sessionId })
        expect(join.ok).toBe(true)

        for (const item of sendOrder) {
          const ack = await emitWithAck<{ ok: boolean; error?: string }>(socket, 'audioChunk', {
            sessionId,
            sequence: item.sequence,
            mimeType: 'audio/webm',
            base64: Buffer.from(`audio-${item.text}`).toString('base64'),
          })
          expect(ack).toEqual({ ok: true })
        }
      } finally {
        socket.close()
      }

      // Storage tolerated out-of-order writes and the gap; the duplicate
      // sequence upserted instead of inserting a second row.
      const chunks = await prisma.transcriptChunk.findMany({
        where: { sessionId },
        orderBy: { sequence: 'asc' },
      })
      expect(chunks.map((c) => c.sequence)).toEqual([0, 1, 2, 4])
      const seqOne = chunks.find((c) => c.sequence === 1)
      expect(seqOne?.text).toBe('seq-1-updated')

      // The transcript endpoint returns rows ordered by sequence regardless of
      // the order they were written in.
      const transcript = await supertest(app.getHttpServer())
        .get(`/api/v1/scribe/sessions/${sessionId}/transcript`)
        .set('Authorization', `Bearer ${user.accessToken}`)
      expect(transcript.status).toBe(200)
      expect(transcript.body.items.map((i: { sequence: number }) => i.sequence)).toEqual([0, 1, 2, 4])
    })
  })
})
