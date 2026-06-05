import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common'
import { context, SpanStatusCode, trace } from '@opentelemetry/api'
import type { Socket } from 'socket.io'
import type { Observable } from 'rxjs'
import { defer } from 'rxjs'
import { finalize, tap } from 'rxjs/operators'

@Injectable()
export class SocketTracingInterceptor implements NestInterceptor {
  intercept(execution: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (execution.getType() !== 'ws') return next.handle()

    const socket = execution.switchToWs().getClient<Socket>()
    const event = execution.getHandler().name
    const namespace = socket.nsp?.name ?? 'unknown'
    const span = trace.getTracer('backend.socketio').startSpan(`socketio.${namespace}.${event}`, {
      attributes: {
        'messaging.system': 'socketio',
        'messaging.destination.name': namespace,
        'messaging.operation.name': 'process',
        'messaging.message.type': event,
      },
    })

    return defer(() =>
      context.with(trace.setSpan(context.active(), span), () => next.handle()),
    ).pipe(
      tap({
        error(err) {
          span.recordException(err instanceof Error ? err : new Error(String(err)))
          span.setStatus({ code: SpanStatusCode.ERROR })
        },
      }),
      finalize(() => span.end()),
    )
  }
}
