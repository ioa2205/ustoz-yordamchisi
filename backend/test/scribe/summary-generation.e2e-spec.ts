import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { AiGatewayClient } from '../../src/modules/ai-gateway/ai-gateway.client.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { StubAiGatewayClient } from '../jobs/stub-ai-gateway-client.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import {
  connectSocket,
  issueSocketToken,
  listenWithRealtime,
  waitForEvent,
} from '../realtime/helpers.js'

describe('Class Scribe summary generation (e2e)', () => {
  let app: NestFastifyApplication
  let baseUrl: string
  let stub: StubAiGatewayClient
  let prisma: PrismaService

  beforeAll(async () => {
    vi.useRealTimers()
    process.env.WORKER_MODE = 'both'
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

  it('end session enqueues summaries, persists rows, and emits summaryReady', async () => {
    const user = await registerAndLogin(app)
    stub.enqueue({ kind: 'success', body: { sessionToken: 'tok_summary' } })
    stub.enqueue({ kind: 'success', body: { ok: true } })
    stub.enqueue({ kind: 'success', body: summaryResponse('teacher') })
    stub.enqueue({ kind: 'success', body: summaryResponse('student') })

    const create = await supertest(app.getHttpServer())
      .post('/api/v1/scribe/sessions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ consentVersion: '2026-01-15' })
    const sessionId = create.body.sessionId as string

    await supertest(app.getHttpServer())
      .post(`/api/v1/scribe/sessions/${sessionId}/consents`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ teacherConsent: true, ipAddress: '127.0.0.1', userAgent: 'vitest' })
    await prisma.transcriptChunk.create({
      data: {
        sessionId,
        sequence: 0,
        startMs: 0,
        endMs: 1000,
        text: 'Today we practiced fractions and checked exit tickets.',
        isFinal: true,
      },
    })

    const token = await issueSocketToken(app, user.accessToken)
    const socket = connectSocket(baseUrl, token, '/jobs')
    const readyPromise = waitForEvent<{ sessionId: string; audience: string }>(
      socket,
      'summaryReady',
      10_000,
    )

    const end = await supertest(app.getHttpServer())
      .post(`/api/v1/scribe/sessions/${sessionId}/end`)
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(end.status).toBe(201)

    const ready = await readyPromise
    expect(ready.sessionId).toBe(sessionId)
    expect(['teacher', 'student']).toContain(ready.audience)

    const summaries = await pollSummaries(app, user.accessToken, sessionId)
    expect(summaries.teacher.content.summary).toContain('teacher')
    expect(summaries.student.content.summary).toContain('student')
    socket.close()
  })
})

function summaryResponse(audience: 'teacher' | 'student') {
  return {
    content: { summary: `${audience} summary`, highlights: [], nextSteps: [] },
    meta: {
      requestId: `summary-${audience}`,
      feature: `summary_${audience}`,
      model: 'stub-model',
      promptVersion: `summary/${audience}/v1`,
      inputTokens: 10,
      outputTokens: 5,
      estimatedCostUsd: '0',
      durationMs: 1,
      cacheHitRatio: null,
    },
  }
}

async function pollSummaries(
  app: NestFastifyApplication,
  accessToken: string,
  sessionId: string,
): Promise<{ teacher: { content: { summary: string } }; student: { content: { summary: string } } }> {
  for (let i = 0; i < 40; i++) {
    const res = await supertest(app.getHttpServer())
      .get(`/api/v1/scribe/sessions/${sessionId}/summaries`)
      .set('Authorization', `Bearer ${accessToken}`)
    if (res.status === 200) return res.body
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error('summaries were not generated in time')
}
