import type { ApiErrorEnvelope } from '@app/types'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown
  readonly requestId?: string

  constructor(init: {
    status: number
    code: string
    message: string
    details?: unknown
    requestId?: string
  }) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.code = init.code
    if (init.details !== undefined) this.details = init.details
    if (init.requestId !== undefined) this.requestId = init.requestId
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError
}

/**
 * Parse a fetch Response (or already-decoded body) into an ApiError. The
 * backend always returns the envelope shape, but we defensively handle a
 * raw body in case the failure happened before the global filter ran
 * (e.g. an edge proxy returned 502 with HTML).
 */
export function toApiError(
  status: number,
  body: unknown,
  fallback?: { requestId?: string },
): ApiError {
  const envelope = (body && typeof body === 'object' && 'error' in body
    ? (body as ApiErrorEnvelope)
    : null)
  const init: ConstructorParameters<typeof ApiError>[0] = {
    status,
    code: envelope?.error?.code ?? `HTTP_${status}`,
    message:
      envelope?.error?.message ??
      (status >= 500 ? 'Server error' : `Request failed (${status})`),
  }
  if (envelope?.error?.details !== undefined) init.details = envelope.error.details
  const requestId = envelope?.error?.requestId ?? fallback?.requestId
  if (requestId) init.requestId = requestId
  return new ApiError(init)
}

/**
 * Translate a known error code into a user-facing message using next-intl.
 * Callers pass `t` from `useTranslations('errors')`; we never import
 * next-intl/react here so this stays usable from non-React code paths.
 */
export function humanizeError(
  err: unknown,
  t: (key: string, fallback?: { fallback: string }) => string,
): string {
  if (!isApiError(err)) {
    return t('errors.unknown', { fallback: 'Something went wrong' })
  }
  return t(`errors.${err.code}`, { fallback: err.message })
}
