export const ErrorCodes = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  UNSUPPORTED_MEDIA_TYPE: 'UNSUPPORTED_MEDIA_TYPE',
  BUSINESS_RULE_VIOLATION: 'BUSINESS_RULE_VIOLATION',
  UPSTREAM_TIMEOUT: 'UPSTREAM_TIMEOUT',
  UPSTREAM_ERROR: 'UPSTREAM_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
} as const

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes]

export const httpStatusToErrorCode = (status: number): ErrorCode => {
  switch (status) {
    case 400:
      return ErrorCodes.VALIDATION_ERROR
    case 401:
      return ErrorCodes.UNAUTHENTICATED
    case 403:
      return ErrorCodes.FORBIDDEN
    case 404:
      return ErrorCodes.NOT_FOUND
    case 409:
      return ErrorCodes.CONFLICT
    case 413:
      return ErrorCodes.PAYLOAD_TOO_LARGE
    case 415:
      return ErrorCodes.UNSUPPORTED_MEDIA_TYPE
    case 422:
      return ErrorCodes.BUSINESS_RULE_VIOLATION
    case 429:
      return ErrorCodes.RATE_LIMITED
    case 503:
      return ErrorCodes.SERVICE_UNAVAILABLE
    case 504:
      return ErrorCodes.UPSTREAM_TIMEOUT
    default:
      return status >= 500 ? ErrorCodes.INTERNAL_ERROR : ErrorCodes.BUSINESS_RULE_VIOLATION
  }
}
