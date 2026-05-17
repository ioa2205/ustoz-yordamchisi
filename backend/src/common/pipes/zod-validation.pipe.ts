import { Injectable, type PipeTransform } from '@nestjs/common'
import type { ZodSchema } from 'zod'
import { BusinessException } from '../exceptions/business.exception.js'
import { ErrorCodes } from '../errors/error-codes.js'

@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value)
    if (!result.success) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.VALIDATION_ERROR,
        message: 'Invalid input',
        details: result.error.issues,
      })
    }
    return result.data
  }
}
