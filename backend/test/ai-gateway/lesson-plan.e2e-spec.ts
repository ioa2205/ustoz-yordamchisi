import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import { Prisma } from '@prisma/client'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { createTestApp } from '../helpers/create-test-app.js'
import { purgeAuthState, registerAndLogin } from '../helpers/auth.helpers.js'
import {
  AiGatewayClient,
  type AiGatewayCallOptions,
  type AiGatewayResponse,
} from '../../src/modules/ai-gateway/ai-gateway.client.js'
import { rethrowAiServiceError } from '../../src/modules/ai-gateway/ai-gateway.errors.js'
import { PrismaService } from '../../src/prisma/prisma.service.js'

/**
 * Mocks the AI service at the `AiGatewayClient` boundary. We swap the whole
 * client rather than installing `msw` so the test stays self-contained and
 * doesn't add a new dependency just for this suite.
 */
interface ClientStub {
  /** Sequence of canned responses or errors to play back, one per call. */
  steps: ClientStep[]
  /** Calls received, in order. */
  calls: { path: string; payload: unknown; options: AiGatewayCallOptions }[]
}

type ClientStep =
  | { kind: 'success'; body: unknown; status?: number }
  | { kind: 'aiError'; upstreamStatus: number; body: { error: { code: string; message: string } } }
  | { kind: 'throw'; error: Error }

const VALID_PLAN_RESPONSE = {
  data: {
    title: 'Introduction to fractions',
    subject: 'Math',
    gradeLevel: '5',
    durationMinutes: 45,
    language: 'en' as const,
    objectives: ['Identify numerator and denominator', 'Compare simple fractions'],
    materials: ['Whiteboard', 'Fraction strips'],
    activities: [
      {
        title: 'Warm-up',
        durationMinutes: 5,
        description: 'Quick discussion of sharing a pizza',
        interaction: 'discussion' as const,
      },
      {
        title: 'Direct instruction',
        durationMinutes: 20,
        description: 'Introduce vocabulary with diagrams',
        interaction: 'lecture' as const,
      },
      {
        title: 'Practice',
        durationMinutes: 15,
        description: 'Pairs work through worksheet',
        interaction: 'group' as const,
      },
      {
        title: 'Exit ticket',
        durationMinutes: 5,
        description: 'Each student writes three fractions',
        interaction: 'assessment' as const,
      },
    ],
    homework: null,
    boardPlan: null,
    assessment: null,
  },
  meta: {
    requestId: 'stub-request-id',
    feature: 'lesson_plan',
    model: 'gemini-2.5-flash',
    promptVersion: 'lesson_plan/v2',
    inputTokens: 200,
    outputTokens: 400,
    estimatedCostUsd: '0.001060',
    durationMs: 42,
    cacheHitRatio: null,
  },
}

class StubAiGatewayClient {
  readonly stub: ClientStub = { steps: [], calls: [] }
  // Mirror real client's `baseUrl` getter so tests can still introspect.
  readonly baseUrl = 'http://stub-ai-service'

  reset(): void {
    this.stub.steps = []
    this.stub.calls = []
  }

  enqueue(step: ClientStep): void {
    this.stub.steps.push(step)
  }

  async post<TIn, TOut>(
    path: string,
    payload: TIn,
    options: AiGatewayCallOptions,
  ): Promise<AiGatewayResponse<TOut>> {
    this.stub.calls.push({ path, payload, options })
    const step = this.stub.steps.shift()
    if (!step) throw new Error(`StubAiGatewayClient: no enqueued step for ${path}`)
    switch (step.kind) {
      case 'success':
        return { status: step.status ?? 200, body: step.body as TOut }
      case 'aiError':
        rethrowAiServiceError(step.upstreamStatus, step.body)
        /* istanbul ignore next */ throw new Error('unreachable')
      case 'throw':
        throw step.error
    }
  }

  async postStream<TIn>(
    _path: string,
    _payload: TIn,
    _options: AiGatewayCallOptions,
  ): Promise<Response> {
    throw new Error('postStream not used in these tests')
  }
}

describe('AI gateway — lesson-plan (e2e)', () => {
  let app: NestFastifyApplication
  let stub: StubAiGatewayClient
  let prisma: PrismaService

  beforeAll(async () => {
    stub = new StubAiGatewayClient()
    app = await createTestApp({
      configure: (b) => b.overrideProvider(AiGatewayClient).useValue(stub),
    })
    prisma = app.get(PrismaService)
  })

  beforeEach(async () => {
    // AiUsageEvent has FK userId → User; clear it before purgeAuthState so the
    // User delete cascade has nothing left to fight with, and so previous
    // runs' seeded `requestId` values don't collide on the unique index.
    await prisma.aiUsageEvent.deleteMany({})
    await purgeAuthState(app)
    stub.reset()
  })

  afterAll(async () => {
    await app.close()
  })

  it('POST /api/v1/ai/lesson-plan returns the AI service body and persists AiUsageEvent', async () => {
    const user = await registerAndLogin(app)
    stub.enqueue({ kind: 'success', body: VALID_PLAN_RESPONSE })

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/ai/lesson-plan?sync=true')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        language: 'en',
        input: {
          subject: 'Math',
          gradeLevel: '5',
          topic: 'fractions',
          durationMinutes: 45,
        },
      })

    // ?sync=true keeps the legacy synchronous body but Phase 6 set the route
    // default to HTTP 202 Accepted (the queued-job path).
    expect(res.status).toBe(202)
    expect(res.body.data.title).toBe('Introduction to fractions')
    expect(res.body.meta.feature).toBe('lesson_plan')

    // The gateway forwarded the userId and the validated payload.
    expect(stub.stub.calls).toHaveLength(1)
    const forwarded = stub.stub.calls[0]!
    expect(forwarded.path).toBe('/v1/lesson-plan')
    expect((forwarded.payload as { userId: string }).userId).toBe(user.userId)

    const events = await prisma.aiUsageEvent.findMany({ where: { userId: user.userId } })
    expect(events).toHaveLength(1)
    const event = events[0]!
    expect(event.feature).toBe('lesson_plan')
    expect(event.success).toBe(true)
    expect(event.model).toBe('gemini-2.5-flash')
    expect(event.promptVersion).toBe('lesson_plan/v2')
    expect(event.inputTokens).toBe(200)
    expect(event.outputTokens).toBe(400)
    expect(Number(event.estimatedCostUsd.toString())).toBeCloseTo(0.00106, 5)
  })

  it('returns 401 without an access token', async () => {
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/ai/lesson-plan?sync=true')
      .send({
        language: 'en',
        input: { subject: 'Math', gradeLevel: '5', topic: 'fractions' },
      })
    expect(res.status).toBe(401)
    expect(stub.stub.calls).toHaveLength(0)
  })

  it('rejects when the user is over the daily budget', async () => {
    const user = await registerAndLogin(app)

    // Seed a prior usage event that exceeds the test budget (default 200 USD).
    await prisma.aiUsageEvent.create({
      data: {
        userId: user.userId,
        feature: 'lesson_plan',
        model: 'gemini-2.5-pro',
        promptVersion: 'lesson_plan/v2',
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: new Prisma.Decimal('999.000000'),
        durationMs: 100,
        success: true,
        requestId: 'seed-usage-event',
      },
    })

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/ai/lesson-plan?sync=true')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        language: 'en',
        input: { subject: 'Math', gradeLevel: '5', topic: 'fractions' },
      })

    expect(res.status).toBe(429)
    expect(res.body.error.code).toBe('AI_BUDGET_EXCEEDED')
    // The AI service must not be called once the budget is blown.
    expect(stub.stub.calls).toHaveLength(0)
  })

  it('persists a failed AiUsageEvent when the AI service returns an error', async () => {
    const user = await registerAndLogin(app)
    stub.enqueue({
      kind: 'aiError',
      upstreamStatus: 422,
      body: {
        error: {
          code: 'AI_CONTENT_FILTERED',
          message: 'Prompt was filtered by Gemini content policy',
        },
      },
    })

    const res = await supertest(app.getHttpServer())
      .post('/api/v1/ai/lesson-plan?sync=true')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        language: 'en',
        input: { subject: 'Math', gradeLevel: '5', topic: 'fractions' },
      })

    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('AI_CONTENT_FILTERED')

    const events = await prisma.aiUsageEvent.findMany({ where: { userId: user.userId } })
    expect(events).toHaveLength(1)
    const event = events[0]!
    expect(event.success).toBe(false)
    expect(event.errorCode).toBe('AI_CONTENT_FILTERED')
  })

  it('rejects malformed payloads with VALIDATION_ERROR', async () => {
    const user = await registerAndLogin(app)
    const res = await supertest(app.getHttpServer())
      .post('/api/v1/ai/lesson-plan?sync=true')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ language: 'klingon', input: { topic: '' } })
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(stub.stub.calls).toHaveLength(0)
  })
})
