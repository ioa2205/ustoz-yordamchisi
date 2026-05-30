import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { AiGatewayClient } from '../../src/modules/ai-gateway/ai-gateway.client.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { StubAiGatewayClient, VALID_PLAN_RESPONSE } from './stub-ai-gateway-client.js'

/**
 * End-to-end check: API enqueues a job, the (in-process) worker picks it up,
 * polling `/jobs/:id` eventually reports `completed` with the response body.
 *
 * Runs in `WORKER_MODE=both` — that flag is set on `process.env` before
 * AppModule is evaluated, so the JobsModule decides at construction time to
 * register processors alongside producers.
 */
describe('Jobs — lesson-plan queue (e2e)', () => {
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

  it('POST /ai/lesson-plan enqueues; GET /jobs/:id completes', async () => {
    const user = await registerAndLogin(app)
    stub.enqueue({ kind: 'success', body: VALID_PLAN_RESPONSE })

    const enqRes = await supertest(app.getHttpServer())
      .post('/api/v1/ai/lesson-plan')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        language: 'en',
        input: { subject: 'Math', gradeLevel: '5', topic: 'fractions', durationMinutes: 45 },
      })

    expect(enqRes.status).toBe(202)
    expect(enqRes.body.status).toBe('queued')
    expect(typeof enqRes.body.jobId).toBe('string')
    const { jobId } = enqRes.body as { jobId: string }

    const final = await pollUntilTerminal(app, user.accessToken, jobId)
    expect(final.status).toBe('completed')
    expect(final.name).toBe('ai-generation:lesson-plan')
    expect(final.result).toMatchObject({
      feature: 'lesson-plan',
      response: { data: { title: 'Introduction to fractions' } },
    })

    const events = await prisma.aiUsageEvent.findMany({ where: { userId: user.userId } })
    expect(events).toHaveLength(1)
    expect(events[0]!.success).toBe(true)
  })

  it('rejects /jobs/:id reads from a non-owner user (404)', async () => {
    const owner = await registerAndLogin(app)
    stub.enqueue({ kind: 'success', body: VALID_PLAN_RESPONSE })

    const enqRes = await supertest(app.getHttpServer())
      .post('/api/v1/ai/lesson-plan')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        language: 'en',
        input: { subject: 'Math', gradeLevel: '5', topic: 'fractions' },
      })
    const { jobId } = enqRes.body as { jobId: string }
    await pollUntilTerminal(app, owner.accessToken, jobId)

    const other = await registerAndLogin(app, `intruder+${Date.now()}@test.local`)
    const res = await supertest(app.getHttpServer())
      .get(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${other.accessToken}`)
    expect(res.status).toBe(404)
  })
})

async function pollUntilTerminal(
  app: NestFastifyApplication,
  accessToken: string,
  jobId: string,
): Promise<{ status: string; result: unknown; name: string; error: string | null }> {
  for (let i = 0; i < 60; i++) {
    const res = await supertest(app.getHttpServer())
      .get(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${accessToken}`)
    if (res.status !== 200) {
      await sleep(250)
      continue
    }
    const body = res.body as { status: string; result: unknown; name: string; error: string | null }
    if (body.status === 'completed' || body.status === 'failed') return body
    await sleep(250)
  }
  throw new Error(`Job ${jobId} did not reach terminal state in time`)
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
