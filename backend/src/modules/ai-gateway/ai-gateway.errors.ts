import { HttpStatus } from '@nestjs/common'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes, type ErrorCode } from '../../common/errors/error-codes.js'

const AI_CODE_STATUS: Partial<Record<ErrorCode, number>> = {
  [ErrorCodes.AI_UPSTREAM_TIMEOUT]: HttpStatus.GATEWAY_TIMEOUT,
  [ErrorCodes.AI_RATE_LIMITED]: HttpStatus.TOO_MANY_REQUESTS,
  [ErrorCodes.AI_INVALID_OUTPUT]: HttpStatus.BAD_GATEWAY,
  [ErrorCodes.AI_CONTENT_FILTERED]: HttpStatus.UNPROCESSABLE_ENTITY,
  [ErrorCodes.AI_BUDGET_EXCEEDED]: HttpStatus.TOO_MANY_REQUESTS,
  [ErrorCodes.VALIDATION_ERROR]: HttpStatus.BAD_REQUEST,
  [ErrorCodes.SERVICE_UNAVAILABLE]: HttpStatus.SERVICE_UNAVAILABLE,
}

const KNOWN_CODES = new Set<string>(Object.values(ErrorCodes))

/**
 * Convert an AI-service envelope into a `BusinessException` so the existing
 * NestJS error filter renders it identically to native errors. Unknown upstream
 * codes collapse to `UPSTREAM_ERROR` so the frontend never sees AI-specific
 * codes leak through unmapped.
 */
export function rethrowAiServiceError(
  upstreamStatus: number,
  upstreamBody: unknown,
): never {
  const error = (upstreamBody as { error?: { code?: string; message?: string; details?: unknown } })
    ?.error
  const rawCode = error?.code
  const code: ErrorCode =
    rawCode && KNOWN_CODES.has(rawCode) ? (rawCode as ErrorCode) : ErrorCodes.UPSTREAM_ERROR
  const status =
    AI_CODE_STATUS[code] ?? (upstreamStatus >= 500 ? HttpStatus.BAD_GATEWAY : upstreamStatus)
  throw new BusinessException({
    status,
    code,
    message: error?.message ?? 'AI service request failed',
    details: error?.details,
  })
}

export function budgetExceededException(spentUsd: number, budgetUsd: number): BusinessException {
  return new BusinessException({
    status: HttpStatus.TOO_MANY_REQUESTS,
    code: ErrorCodes.AI_BUDGET_EXCEEDED,
    message: `Daily AI budget exceeded ($${spentUsd.toFixed(2)} / $${budgetUsd.toFixed(2)})`,
    details: { spentUsd, budgetUsd },
  })
}

export function upstreamTimeoutException(): BusinessException {
  return new BusinessException({
    status: HttpStatus.GATEWAY_TIMEOUT,
    code: ErrorCodes.AI_UPSTREAM_TIMEOUT,
    message: 'AI service did not respond in time',
  })
}

export function upstreamUnavailableException(reason: string): BusinessException {
  return new BusinessException({
    status: HttpStatus.BAD_GATEWAY,
    code: ErrorCodes.UPSTREAM_ERROR,
    message: `AI service unreachable: ${reason}`,
  })
}
