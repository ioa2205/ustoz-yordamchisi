import type { TestingModuleBuilder } from '@nestjs/testing'
import { AiGatewayClient } from '../../../src/modules/ai-gateway/ai-gateway.client.js'
import { ErrorCodes } from '../../../src/common/errors/error-codes.js'
import {
  StubAiGatewayClient,
  VALID_PLAN_RESPONSE,
  type ClientStep,
} from '../../jobs/stub-ai-gateway-client.js'

/**
 * Centralised AI-service mock. The concrete stub already lives next to the
 * queue suites (`test/jobs/stub-ai-gateway-client.ts`); this module re-exports
 * it so every AI-dependent spec imports from one place, and adds the canonical
 * error fixtures + a `configure` helper for `createTestApp`.
 */
export { StubAiGatewayClient, VALID_PLAN_RESPONSE }
export type { ClientStep }

/**
 * Returns a `configure` callback that swaps the real `AiGatewayClient` for a
 * stub:  `createTestApp({ configure: withStubAiGateway(stub) })`.
 */
export function withStubAiGateway(stub: StubAiGatewayClient) {
  return (builder: TestingModuleBuilder): TestingModuleBuilder =>
    builder.overrideProvider(AiGatewayClient).useValue(stub)
}

/** An `aiError` step the upstream Python service would return. */
function aiError(upstreamStatus: number, code: string, message: string): ClientStep {
  return { kind: 'aiError', upstreamStatus, body: { error: { code, message } } }
}

/** Ready-made upstream error steps mirroring `ai-gateway.errors.ts` mappings. */
export const AI_ERROR_STEPS = {
  contentFiltered: (): ClientStep =>
    aiError(422, ErrorCodes.AI_CONTENT_FILTERED, 'Prompt was blocked by the content filter'),
  budgetExceeded: (): ClientStep =>
    aiError(429, ErrorCodes.AI_BUDGET_EXCEEDED, 'Daily AI budget exceeded'),
  rateLimited: (): ClientStep =>
    aiError(429, ErrorCodes.AI_RATE_LIMITED, 'Upstream rate limit hit'),
  invalidOutput: (): ClientStep =>
    aiError(502, ErrorCodes.AI_INVALID_OUTPUT, 'AI returned malformed output'),
  upstreamTimeout: (): ClientStep =>
    aiError(504, ErrorCodes.AI_UPSTREAM_TIMEOUT, 'AI service did not respond in time'),
} as const

/** A success step wrapping a (by default valid) lesson-plan body. */
export function aiSuccess(body: unknown = VALID_PLAN_RESPONSE, status = 200): ClientStep {
  return { kind: 'success', body, status }
}

/** A malformed success body — valid HTTP 200 but missing required plan fields. */
export const MALFORMED_PLAN_RESPONSE = {
  data: { title: null, activities: [] },
  meta: VALID_PLAN_RESPONSE.meta,
}
