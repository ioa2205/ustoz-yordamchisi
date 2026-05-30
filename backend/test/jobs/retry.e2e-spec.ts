import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { AiGatewayClient } from '../../src/modules/ai-gateway/ai-gateway.client.js'
import { getQueueToken } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { QueueName } from '../../src/modules/jobs/queues.js'
import { StubAiGatewayClient, VALID_PLAN_RESPONSE } from './stub-ai-gateway-client.js'

/**
 * Two upstream 503s, then success — the job must complete on the 3rd attempt.
 * The default backoff (exponential 1s/4s/16s/64s/256s) would make this test
 * sleep for ~5 s minimum, which is fine inside the suite's 30 s timeout but
 * not great. We override `attempts`/`backoff` on the enqueue to keep the
 * inter-attempt gap small.
 */
describe('Jobs — retry behavior (e2e)', () => {
  let app: NestFastifyApplication
  let stub: StubAiGatewayClient
  let prisma: PrismaService

  beforeAll(async () => {
    process.env.WORKER_MODE = 'both'
    stub = new StubAiGatewayClient()
    app = await createTestApp({
      configure: (b) => b.overrideProvider(AiGatewayClient).useValue(stub),
    })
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

  it('AI client errors twice then succeeds — job completes on attempt 3', async () => {
    const user = await registerAndLogin(app)
    // First two attempts fail with a retriable upstream error, third succeeds.
    stub.enqueue({
      kind: 'aiError',
      upstreamStatus: 503,
      body: { error: { code: 'SERVICE_UNAVAILABLE', message: 'upstream' } },
    })
    stub.enqueue({
      kind: 'aiError',
      upstreamStatus: 503,
      body: { error: { code: 'SERVICE_UNAVAILABLE', message: 'upstream' } },
    })
    stub.enqueue({ kind: 'success', body: VALID_PLAN_RESPONSE })

    // Enqueue directly via the queue API (rather than the HTTP route) so we
    // can override `attempts` + `backoff` for a fast test cadence.
    const queue = app.get<Queue>(getQueueToken(QueueName.AiGeneration))
    const job = await queue.add(
      'lesson-plan',
      {
        requestId: `req-retry-${Date.now()}`,
        userId: user.userId,
        feature: 'lesson-plan' as const,
        payload: {
          language: 'en' as const,
          input: { subject: 'Math', gradeLevel: '5', topic: 'fractions', durationMinutes: 45 },
        },
      },
      { attempts: 3, backoff: { type: 'fixed', delay: 250 } },
    )

    const final = await pollUntilTerminal(app, user.accessToken, job.id!)
    expect(final.status).toBe('completed')
    // The processor records attemptsMade — 3 calls reached the AI stub.
    expect(stub.stub.calls).toHaveLength(3)
    expect(final.attempts).toBe(3)
  })
})

async function pollUntilTerminal(
  app: NestFastifyApplication,
  accessToken: string,
  jobId: string,
): Promise<{ status: string; attempts: number; result: unknown; error: string | null }> {
  for (let i = 0; i < 120; i++) {
    const res = await supertest(app.getHttpServer())
      .get(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${accessToken}`)
    if (res.status !== 200) {
      await sleep(250)
      continue
    }
    const body = res.body as {
      status: string
      attempts: number
      result: unknown
      error: string | null
    }
    if (body.status === 'completed' || body.status === 'failed') return body
    await sleep(250)
  }
  throw new Error(`Job ${jobId} did not reach terminal state in time`)
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
