import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { getQueueToken } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { AiGatewayClient } from '../../src/modules/ai-gateway/ai-gateway.client.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { QueueName } from '../../src/modules/jobs/queues.js'
import { JobBookkeepingService } from '../../src/modules/jobs/job-bookkeeping.service.js'
import { StubAiGatewayClient } from './stub-ai-gateway-client.js'

/**
 * Every attempt fails — the job must end in `failed` after exhausting attempts
 * and the bookkeeping service must have incremented `bullmq_dead_letter_total`.
 */
describe('Jobs — dead letter (e2e)', () => {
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

  it('exhausts attempts and surfaces a dead-letter counter increment', async () => {
    const user = await registerAndLogin(app)
    // Enqueue 2 attempts' worth of failures (matching `attempts: 2` below).
    for (let i = 0; i < 2; i++) {
      stub.enqueue({
        kind: 'aiError',
        upstreamStatus: 500,
        body: { error: { code: 'INTERNAL_ERROR', message: 'boom' } },
      })
    }

    const bookkeeping = app.get(JobBookkeepingService)
    const before = bookkeeping.counters.bullmq_dead_letter_total

    const queue = app.get<Queue>(getQueueToken(QueueName.AiGeneration))
    const job = await queue.add(
      'lesson-plan',
      {
        requestId: `req-dlq-${Date.now()}`,
        userId: user.userId,
        feature: 'lesson-plan' as const,
        payload: {
          language: 'en' as const,
          input: { subject: 'Math', gradeLevel: '5', topic: 'fractions', durationMinutes: 45 },
        },
      },
      { attempts: 2, backoff: { type: 'fixed', delay: 100 } },
    )

    const final = await pollUntilTerminal(app, user.accessToken, job.id!)
    expect(final.status).toBe('failed')
    expect(final.error).toBeTruthy()

    // QueueEvents are async — give the bookkeeping listener a moment to
    // observe the failure.
    for (let i = 0; i < 20; i++) {
      if (bookkeeping.counters.bullmq_dead_letter_total > before) break
      await sleep(100)
    }
    expect(bookkeeping.counters.bullmq_dead_letter_total).toBeGreaterThan(before)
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
