import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common'
import type { Observable } from 'rxjs'

/**
 * Placeholder for future response-envelope normalization.
 *
 * The architecture says single resources return bare objects (no envelope), and
 * list endpoints return `{ data, pageInfo }` explicitly per controller. So this
 * interceptor is a pass-through for now — it exists as the documented seam to
 * grow into if we ever need to normalize globally.
 */
@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle()
  }
}
