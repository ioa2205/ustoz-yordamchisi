import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { AiGatewayClient } from '../../src/modules/ai-gateway/ai-gateway.client.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { StubAiGatewayClient } from '../jobs/stub-ai-gateway-client.js'
import {
  connectSocket,
  emitWithAck,
  issueSocketToken,
  listenWithRealtime,
} from '../realtime/helpers.js'

describe('Class Scribe chunk streaming (e2e)', () => {
  let app: NestFastifyApplication
  let baseUrl: string
  let stub: StubAiGatewayClient
  let prisma: PrismaService

  beforeAll(async () => {
    vi.useRealTimers()
    stub = new StubAiGatewayClient()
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

  it('persists transcript chunks returned by the mocked AI service', async () => {
    const user = await registerAndLogin(app)
    stub.enqueue({ kind: 'success', body: { sessionToken: 'tok_chunks' } })
    for (let sequence = 0; sequence < 10; sequence++) {
      stub.enqueue({
        kind: 'success',
        body: {
          text: `transcript ${sequence}`,
          isFinal: true,
          startMs: sequence * 1000,
          endMs: sequence * 1000 + 900,
          speakerLabel: 'unknown',
        },
      })
    }

    const create = await supertest(app.getHttpServer())
      .post('/api/v1/scribe/sessions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ consentVersion: '2026-01-15' })
    const sessionId = create.body.sessionId as string

    await supertest(app.getHttpServer())
      .post(`/api/v1/scribe/sessions/${sessionId}/consents`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ teacherConsent: true, ipAddress: '127.0.0.1', userAgent: 'vitest' })

    const token = await issueSocketToken(app, user.accessToken)
    const socket = connectSocket(baseUrl, token, '/scribe')
    try {
      const join = await emitWithAck<{ ok: true }>(socket, 'joinSession', { sessionId })
      expect(join.ok).toBe(true)

      for (let sequence = 0; sequence < 10; sequence++) {
        const ack = await emitWithAck<{ ok: boolean; error?: string }>(socket, 'audioChunk', {
          sessionId,
          sequence,
          mimeType: 'audio/webm',
          base64: Buffer.from(`audio ${sequence}`).toString('base64'),
        })
        expect(ack).toEqual({ ok: true })
      }
    } finally {
      socket.close()
    }

    const chunks = await prisma.transcriptChunk.findMany({
      where: { sessionId },
      orderBy: { sequence: 'asc' },
    })
    expect(chunks.map((chunk) => chunk.text)).toEqual(
      Array.from({ length: 10 }, (_, sequence) => `transcript ${sequence}`),
    )
  })
})
