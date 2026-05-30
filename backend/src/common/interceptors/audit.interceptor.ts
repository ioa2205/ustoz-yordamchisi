import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { FastifyRequest } from 'fastify'
import { type Observable, catchError, from, map, mergeMap, throwError } from 'rxjs'
import { AUDIT_ACTION_KEY } from '../decorators/audit-action.decorator.js'
import {
  AUDIT_CAPTURE_KEY,
  type AuditCaptureMode,
} from '../decorators/audit-capture.decorator.js'
import type { AdminAuditContext } from '../decorators/audit-context.decorator.js'
import type { AuthUser } from '../types/auth.types.js'
import { AuditService } from '../../modules/admin/services/audit.service.js'

type AuditRequest = FastifyRequest & {
  user?: AuthUser
  adminAudit?: AdminAuditContext
}

const errMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err)

/**
 * Wraps every `@AuditAction`-decorated route. On success it writes one
 * `AdminAuditLog` row; on failure it writes a `${action}.failed` row and
 * re-throws the original error untouched. Routes without `@AuditAction` (every
 * non-admin route, plus admin routes marked `@NoAudit`) pass straight through.
 *
 * Registered as an `APP_INTERCEPTOR` by `AdminModule`. It is global in scope but
 * inert for any handler that lacks the `@AuditAction` metadata, so co-locating
 * it with the admin module is purely organizational.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name)

  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle()

    const action = this.reflector.getAllAndOverride<string | undefined>(AUDIT_ACTION_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (!action) return next.handle()

    const capture =
      this.reflector.getAllAndOverride<AuditCaptureMode | undefined>(AUDIT_CAPTURE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'both'

    const req = context.switchToHttp().getRequest<AuditRequest>()
    // Seed the scratch space before the handler runs so `@AuditContext()` and
    // the post-handler `record()` below share the same mutable object.
    if (!req.adminAudit) req.adminAudit = {}

    return next.handle().pipe(
      mergeMap((body: unknown) =>
        from(this.record(action, capture, req, body, null)).pipe(map(() => body)),
      ),
      catchError((err: unknown) =>
        from(this.record(`${action}.failed`, capture, req, undefined, err)).pipe(
          mergeMap(() => throwError(() => err)),
        ),
      ),
    )
  }

  private async record(
    action: string,
    capture: AuditCaptureMode,
    req: AuditRequest,
    successBody: unknown,
    error: unknown,
  ): Promise<void> {
    try {
      const ctx = req.adminAudit ?? {}
      if (ctx.skip) return
      const user = req.user
      // Admin routes are guarded; an unattributable write should never occur.
      if (!user) return

      // When an admin acts while impersonating, the real actor is the
      // impersonator and the impersonated user is recorded separately.
      const adminId = user.impersonator ?? user.userId
      const impersonating = user.impersonator ? user.userId : undefined

      const params = (req.params ?? {}) as Record<string, string | undefined>
      const bodyObj = (req.body ?? {}) as Record<string, unknown>
      const targetId = ctx.targetId ?? params.id ?? params.userId ?? params.noteId
      const reason =
        ctx.reason ?? (typeof bodyObj.reason === 'string' ? bodyObj.reason : undefined)

      const wantBefore = capture === 'before' || capture === 'both'
      const wantAfter = capture === 'after' || capture === 'both'

      const before = wantBefore ? ctx.before : undefined
      let after: unknown
      if (error) {
        after = { failed: true, error: errMessage(error) }
      } else if (wantAfter) {
        after = ctx.after ?? successBody
      }

      const base = {
        adminId,
        targetType: ctx.targetType,
        reason,
        impersonating,
        requestId: String(req.id ?? ''),
        ipAddress: req.ip,
        userAgent:
          typeof req.headers['user-agent'] === 'string'
            ? req.headers['user-agent']
            : undefined,
      }

      await this.audit.log({ ...base, action, targetId, before, after })

      // Bulk actions emit one row per affected target.
      for (const extra of ctx.extraEntries ?? []) {
        await this.audit.log({
          ...base,
          action: extra.action,
          targetType: extra.targetType ?? ctx.targetType,
          targetId: extra.targetId ?? targetId,
          reason: extra.reason ?? reason,
          before: extra.before,
          after: extra.after,
        })
      }
    } catch (err) {
      // Auditing must never break the user-facing request.
      this.logger.error(
        { err: errMessage(err), action },
        'audit interceptor failed to record entry',
      )
    }
  }
}
