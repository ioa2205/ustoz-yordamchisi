import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common'
import { defer, finalize, switchMap, type Observable } from 'rxjs'
import { RuntimeService } from './runtime.service.js'

/** A socket may disconnect while its last audio chunk is still being saved. */
@Injectable()
export class RuntimeWorkInterceptor implements NestInterceptor {
  constructor(private readonly runtime: RuntimeService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'ws') return next.handle()
    return defer(() => this.runtime.enter()).pipe(
      switchMap((release) => defer(() => next.handle()).pipe(finalize(release))),
    )
  }
}
