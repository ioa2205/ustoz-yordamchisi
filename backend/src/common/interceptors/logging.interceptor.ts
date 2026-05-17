import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { Observable } from 'rxjs'
import { tap } from 'rxjs/operators'

type AuthenticatedRequest = FastifyRequest & {
  user?: { id?: string; sub?: string }
}

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP')

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle()

    const http = context.switchToHttp()
    const req = http.getRequest<AuthenticatedRequest>()
    const reply = http.getResponse<FastifyReply>()
    const start = process.hrtime.bigint()

    return next.handle().pipe(
      tap({
        next: () => this.log(req, reply, start),
        error: () => this.log(req, reply, start),
      }),
    )
  }

  private log(req: AuthenticatedRequest, reply: FastifyReply, start: bigint): void {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000
    const userId = req.user?.id ?? req.user?.sub
    this.logger.log({
      route: req.routeOptions?.url ?? req.url,
      method: req.method,
      status: reply.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
      requestId: req.id,
      userId,
    })
  }
}
