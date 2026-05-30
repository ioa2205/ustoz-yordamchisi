import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import { AiGatewayClient } from '../../src/modules/ai-gateway/ai-gateway.client.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { StubAiGatewayClient, VALID_PLAN_RESPONSE } from '../jobs/stub-ai-gateway-client.js'

describe('Lessons — generate (e2e)', () => {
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
    await prisma.lessonPlan.deleteMany({})
    await prisma.aiUsageEvent.deleteMany({})
    await purgeAuthState(app)
    stub.reset()
  })

  afterAll(async () => {
    await app.close()
  })

  it('POST /lessons/generate enqueues, worker persists a LessonPlan row', async () => {
    const user = await registerAndLogin(app)
    stub.enqueue({ kind: 'success', body: VALID_PLAN_RESPONSE })

    const enq = await supertest(app.getHttpServer())
      .post('/api/v1/lessons/generate')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        language: 'en',
        input: { subject: 'Math', gradeLevel: '5', topic: 'fractions', durationMinutes: 45 },
      })
    expect(enq.status).toBe(202)
    const { jobId } = enq.body as { jobId: string }

    const final = await poll(app, user.accessToken, jobId)
    expect(final.status).toBe('completed')
    expect((final.result as { lessonPlanId?: string }).lessonPlanId).toBeTruthy()

    const rows = await prisma.lessonPlan.findMany({ where: { ownerId: user.userId } })
    expect(rows).toHaveLength(1)
    expect(rows[0]!.title).toBe('Introduction to fractions')
    expect(rows[0]!.promptVersion).toBe('lesson_plan/v2')

    // The row is also visible via GET /lessons
    const list = await supertest(app.getHttpServer())
      .get('/api/v1/lessons')
      .set('Authorization', `Bearer ${user.accessToken}`)
    expect(list.body.items).toHaveLength(1)
  })
})

async function poll(
  app: NestFastifyApplication,
  token: string,
  jobId: string,
): Promise<{ status: string; result: unknown }> {
  for (let i = 0; i < 80; i++) {
    const res = await supertest(app.getHttpServer())
      .get(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${token}`)
    if (res.status === 200) {
      const body = res.body as { status: string; result: unknown }
      if (body.status === 'completed' || body.status === 'failed') return body
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`job ${jobId} did not finish`)
}
