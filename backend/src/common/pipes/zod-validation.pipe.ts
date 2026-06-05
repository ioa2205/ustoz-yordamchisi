import { Injectable, type ArgumentMetadata, type PipeTransform } from '@nestjs/common'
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

  transform(value: unknown, metadata?: ArgumentMetadata): TypeOf<S> {
    // `@UsePipes` binds this pipe to EVERY handler parameter. Custom param
    // decorators (e.g. `@CurrentUser`) must not be validated against the
    // request schema — otherwise a handler like `(@CurrentUser u, @Body b)`
    // validates the user object and always 400s. Only validate the request
    // payload (body/query/param); pass custom args through untouched.
    if (metadata && metadata.type === 'custom') return value as TypeOf<S>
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
