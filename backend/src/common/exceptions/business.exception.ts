import { HttpException } from '@nestjs/common'
import type { ErrorCode } from '../errors/error-codes.js'

export interface BusinessExceptionInit {
  status: number
  code: ErrorCode
  message: string
  details?: unknown
}

export class BusinessException extends HttpException {
  readonly code: ErrorCode
  readonly details?: unknown

  constructor(init: BusinessExceptionInit) {
    super(
      {
        code: init.code,
        message: init.message,
        details: init.details,
      },
      init.status,
    )
    this.code = init.code
    if (init.details !== undefined) this.details = init.details
  }
}
