import {
  type AiGatewayCallOptions,
  type AiGatewayResponse,
} from '../../src/modules/ai-gateway/ai-gateway.client.js'
import { rethrowAiServiceError } from '../../src/modules/ai-gateway/ai-gateway.errors.js'

/**
 * Mirrors `backend/test/ai-gateway/lesson-plan.e2e-spec.ts`'s stub but exposed
 * as a reusable class so the queue suites can share canned responses. We swap
 * the whole `AiGatewayClient` provider rather than mocking fetch — that's how
 * the upstream sync test does it; queue tests follow suit for consistency.
 */
export type ClientStep =
  | { kind: 'success'; body: unknown; status?: number }
  | { kind: 'aiError'; upstreamStatus: number; body: { error: { code: string; message: string } } }
  | { kind: 'throw'; error: Error }

export class StubAiGatewayClient {
  readonly stub: {
    steps: ClientStep[]
    calls: { path: string; payload: unknown; options: AiGatewayCallOptions }[]
  } = { steps: [], calls: [] }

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

export const VALID_PLAN_RESPONSE = {
  data: {
    title: 'Introduction to fractions',
    subject: 'Math',
    gradeLevel: '5',
    durationMinutes: 45,
    language: 'en' as const,
    objectives: ['Identify numerator and denominator'],
    materials: ['Whiteboard'],
    activities: [
      {
        title: 'Warm-up',
        durationMinutes: 5,
        description: 'Quick discussion',
        interaction: 'discussion' as const,
      },
      {
        title: 'Lecture',
        durationMinutes: 30,
        description: 'Direct instruction',
        interaction: 'lecture' as const,
      },
      {
        title: 'Exit ticket',
        durationMinutes: 10,
        description: 'Quick check',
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
