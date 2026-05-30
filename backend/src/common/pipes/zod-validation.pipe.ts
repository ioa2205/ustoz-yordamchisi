import { Injectable, type PipeTransform } from '@nestjs/common'
import type { TypeOf, ZodTypeAny } from 'zod'
import { BusinessException } from '../exceptions/business.exception.js'
import { ErrorCodes } from '../errors/error-codes.js'

/**
 * Validates a request payload against a Zod schema. Generic over the schema
 * itself (not just its output) so schemas with `.transform()` / `.coerce` /
 * `.default()` — where the parsed input type differs from the output type —
 * type-check correctly.
 */
@Injectable()
export class ZodValidationPipe<S extends ZodTypeAny>
  implements PipeTransform<unknown, TypeOf<S>>
{
  constructor(private readonly schema: S) {}

  transform(value: unknown): TypeOf<S> {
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
