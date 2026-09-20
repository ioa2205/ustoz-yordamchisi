import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'
import type { Observable } from 'rxjs'
import { resolveTenantScope } from '../../prisma/resolve-tenant-scope.js'
import { TenantContextService } from '../../prisma/tenant-context.service.js'
import type { AuthUser } from '../types/auth.types.js'

type AuthenticatedRequest = FastifyRequest & { user?: AuthUser }

/**
 * Phase 3 — establishes the tenant scope for every authenticated HTTP request.
 *
 * Runs after the auth guards (Nest orders guards before interceptors), so
 * `req.user` carries the role plus the `schoolId`/`regionId` claims minted in
 * Phase 2. The resolved scope is what the tenant Prisma proxy uses to set the
 * RLS GUCs and to stamp writes.
 *
 * Unauthenticated routes (login, health, contact form) establish no scope.
 * That is intentional: they must not touch tenant tables, and the proxy throws
 * loudly if they do.
 */
@Injectable()
export class TenantScopeInterceptor implements NestInterceptor {
  private readonly logger = new Logger(TenantScopeInterceptor.name)

  constructor(private readonly tenant: TenantContextService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle()

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const user = req.user
    if (!user?.userId) return next.handle()

    const scope = resolveTenantScope(user)
    this.tenant.enter(scope, `http:${req.method} ${req.routeOptions?.url ?? req.url}`)

    // Cross-school access is the thing the ministry will ask us to prove we
    // track. Record who widened scope, on which route — the row-level audit of
    // *what* they read stays with the existing AdminAuditLog writes.
    if (scope.scope !== 'school') {
      this.logger.log({
        event: 'tenant_scope_widened',
        scope: scope.scope,
        regionId: scope.regionId,
        userId: user.userId,
        role: user.role,
        impersonator: user.impersonator,
        route: req.routeOptions?.url ?? req.url,
        method: req.method,
        requestId: req.id,
      })
    }

    return next.handle()
  }
}
