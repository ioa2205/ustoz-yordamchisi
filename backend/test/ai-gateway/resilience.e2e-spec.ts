import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { resetDb } from '../helpers/test-db.js'
import { registerAndLogin } from '../helpers/auth.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import {
  StubAiGatewayClient,
  withStubAiGateway,
  AI_ERROR_STEPS,
  aiSuccess,
  MALFORMED_PLAN_RESPONSE,
  VALID_PLAN_RESPONSE,
} from '../helpers/mocks/index.js'

/**
 * Resilience coverage for the AI gateway — extends `lesson-plan.e2e-spec.ts`.
 *
 * The synchronous lesson-plan route (`POST /ai/lesson-plan?sync=true`) drives
 * `AiGatewayService.lessonPlan` -> `AiGatewayClient.post`, so it is the cheapest
 * surface to exercise the gateway's error mapping end to end. We swap the real
 * `AiGatewayClient` for a `StubAiGatewayClient` and enqueue one step per call;
 * the stub replays `aiError` steps through the real `rethrowAiServiceError`, so
 * the upstream-status -> `BusinessException` mapping is exercised faithfully and
 * the global `HttpExceptionFilter` renders the canonical `{ error: { code } }`
 * envelope.
 *
 * Note on retries: the gateway performs no in-process retry — each HTTP request
 * consumes exactly one enqueued step. "Retry behaviour" here means a transient
 * upstream failure does not poison the client, and a fresh (client-driven)
 * request recovers cleanly.
 */

const VALID_BODY = {
  language: 'en' as const,
  input: {
    subject: 'Math',
    gradeLevel: '5',
    topic: 'fractions',
    durationMinutes: 45,
  },
}

describe('AI gateway — resilience (e2e)', () => {
  let app: NestFastifyApplication
  let stub: StubAiGatewayClient
  let prisma: PrismaService

  beforeAll(async () => {
    stub = new StubAiGatewayClient()
    app = await createTestApp({ configure: withStubAiGateway(stub) })
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    await resetDb(app)
    stub.reset()
  })

  afterAll(async () => {
    await app.close()
  })

  const postPlan = (token: string, body: object = VALID_BODY) =>
    supertest(app.getHttpServer())
      .post('/api/v1/ai/lesson-plan?sync=true')
      .set('Authorization', `Bearer ${token}`)
      .send(body)

  it('maps an upstream TIMEOUT to a 504 AI_UPSTREAM_TIMEOUT envelope', async () => {
    const user = await registerAndLogin(app)
    stub.enqueue(AI_ERROR_STEPS.upstreamTimeout())

    const res = await postPlan(user.accessToken)

    expect(res.status).toBe(504)
    expect(res.body.error).toBeDefined()
    expect(res.body.error.code).toBe('AI_UPSTREAM_TIMEOUT')

    // The gateway made exactly one upstream call (no hidden auto-retry) ...
    expect(stub.stub.calls).toHaveLength(1)
    expect(stub.stub.calls[0]!.path).toBe('/v1/lesson-plan')

    // ... and a failed usage event was persisted for accounting/observability.
    const events = await prisma.aiUsageEvent.findMany({ where: { userId: user.userId } })
    expect(events).toHaveLength(1)
    expect(events[0]!.success).toBe(false)
    expect(events[0]!.errorCode).toBe('AI_UPSTREAM_TIMEOUT')
  })

  it('maps an upstream RATE_LIMITED error to a 429 AI_RATE_LIMITED envelope', async () => {
    const user = await registerAndLogin(app)
    stub.enqueue(AI_ERROR_STEPS.rateLimited())

    const res = await postPlan(user.accessToken)

    expect(res.status).toBe(429)
    expect(res.body.error).toBeDefined()
    expect(res.body.error.code).toBe('AI_RATE_LIMITED')

    const events = await prisma.aiUsageEvent.findMany({ where: { userId: user.userId } })
    expect(events).toHaveLength(1)
    expect(events[0]!.success).toBe(false)
    expect(events[0]!.errorCode).toBe('AI_RATE_LIMITED')
  })

  it('rejects MALFORMED upstream output as a 502 AI_INVALID_OUTPUT envelope', async () => {
    // The Python service validates its own LLM output and returns
    // AI_INVALID_OUTPUT (HTTP 502) when the model emits an unusable plan; the
    // stub replays that exact upstream envelope.
    const user = await registerAndLogin(app)
    stub.enqueue(AI_ERROR_STEPS.invalidOutput())

    const res = await postPlan(user.accessToken)

    expect(res.status).toBe(502)
    expect(res.body.error).toBeDefined()
    expect(res.body.error.code).toBe('AI_INVALID_OUTPUT')

    const events = await prisma.aiUsageEvent.findMany({ where: { userId: user.userId } })
    expect(events).toHaveLength(1)
    expect(events[0]!.success).toBe(false)
    expect(events[0]!.errorCode).toBe('AI_INVALID_OUTPUT')
  })

  it('passes a malformed 200 body through (gateway does not re-validate upstream output)', async () => {
    // A structurally malformed but HTTP-200 success body is NOT re-validated at
    // the NestJS gateway boundary — response-schema enforcement is the upstream
    // service's responsibility. We assert the actual contract: the route does
    // not 5xx-crash and the (malformed) body is forwarded. This documents that
    // AI_INVALID_OUTPUT is produced upstream, not synthesised here.
    const user = await registerAndLogin(app)
    stub.enqueue(aiSuccess(MALFORMED_PLAN_RESPONSE))

    const res = await postPlan(user.accessToken)

    // Sync route success path is HTTP 202 (controller @HttpCode(ACCEPTED)).
    expect(res.status).toBe(202)
    expect(res.status).toBeLessThan(500)
    // The malformed envelope flowed through unchanged.
    expect(res.body.data.title).toBeNull()
    expect(res.body.data.activities).toEqual([])

    // Usage was recorded as a success (the gateway saw a 2xx from upstream).
    const events = await prisma.aiUsageEvent.findMany({ where: { userId: user.userId } })
    expect(events).toHaveLength(1)
    expect(events[0]!.success).toBe(true)
  })

  it('recovers on a client-driven retry: a transient timeout then a fresh success', async () => {
    const user = await registerAndLogin(app)

    // First attempt: upstream times out.
    stub.enqueue(AI_ERROR_STEPS.upstreamTimeout())
    const failed = await postPlan(user.accessToken)
    expect(failed.status).toBe(504)
    expect(failed.body.error.code).toBe('AI_UPSTREAM_TIMEOUT')

    // The transient failure must not poison the client. A retry succeeds.
    stub.enqueue(aiSuccess(VALID_PLAN_RESPONSE))
    const ok = await postPlan(user.accessToken)
    expect(ok.status).toBe(202)
    expect(ok.body.data.title).toBe('Introduction to fractions')
    expect(ok.body.meta.feature).toBe('lesson_plan')

    // Two independent requests => two upstream calls, in order.
    expect(stub.stub.calls).toHaveLength(2)
    expect(stub.stub.calls.every((c) => c.path === '/v1/lesson-plan')).toBe(true)

    // Both attempts were accounted for: one failed, one succeeded.
    const events = await prisma.aiUsageEvent.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: 'asc' },
    })
    expect(events).toHaveLength(2)
    expect(events.some((e) => e.success === false && e.errorCode === 'AI_UPSTREAM_TIMEOUT')).toBe(
      true,
    )
    expect(events.some((e) => e.success === true)).toBe(true)
  })

  it('returns 401 and never touches the gateway without an access token', async () => {
    stub.enqueue(aiSuccess(VALID_PLAN_RESPONSE))

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/ai/lesson-plan?sync=true')
      .send(VALID_BODY)

    expect(res.status).toBe(401)
    expect(stub.stub.calls).toHaveLength(0)
  })

  it("does not leak one user's usage budget or errors into another user's request", async () => {
    // Ownership/isolation negative: an error charged to user A must not affect
    // user B, and B's request resolves against B's own (empty) usage history.
    const userA = await registerAndLogin(app)
    const userB = await registerAndLogin(app)

    stub.enqueue(AI_ERROR_STEPS.rateLimited())
    const aRes = await postPlan(userA.accessToken)
    expect(aRes.status).toBe(429)

    stub.enqueue(aiSuccess(VALID_PLAN_RESPONSE))
    const bRes = await postPlan(userB.accessToken)
    expect(bRes.status).toBe(202)
    expect(bRes.body.data.title).toBe('Introduction to fractions')

    const aEvents = await prisma.aiUsageEvent.findMany({ where: { userId: userA.userId } })
    const bEvents = await prisma.aiUsageEvent.findMany({ where: { userId: userB.userId } })
    expect(aEvents).toHaveLength(1)
    expect(aEvents[0]!.success).toBe(false)
    expect(bEvents).toHaveLength(1)
    expect(bEvents[0]!.success).toBe(true)
  })
})
