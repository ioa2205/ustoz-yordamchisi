import { createParamDecorator, type ExecutionContext } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'

/** Request property under which the per-request audit scratch space lives. */
export const ADMIN_AUDIT_CONTEXT = 'adminAudit'

/** One extra `AdminAuditLog` row — used by bulk actions that audit per target. */
export interface AdminAuditExtraEntry {
  action: string
  targetType?: string
  targetId?: string
  before?: unknown
  after?: unknown
  reason?: string
}

/**
 * Mutable per-request audit scratch space. The `AuditInterceptor` seeds an empty
 * object onto the request before the handler runs; handlers populate it so the
 * resulting audit row carries a precise `before`/`after`/`targetId`/`reason`.
 */
export interface AdminAuditContext {
  targetType?: string
  targetId?: string
  reason?: string
  before?: unknown
  after?: unknown
  /** Suppress the audit row entirely for this request (rare — prefer @NoAudit). */
  skip?: boolean
  /** Additional rows; each becomes its own `AdminAuditLog` row (bulk actions). */
  extraEntries?: AdminAuditExtraEntry[]
}

type RequestWithAudit = FastifyRequest & { adminAudit?: AdminAuditContext }

/**
 * Injects the mutable {@link AdminAuditContext} for the current request.
 * Handlers write to it to give the audit row precise before/after snapshots,
 * e.g. `auditCtx.before = existingNote` before an update.
 */
export const AuditContext = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AdminAuditContext => {
    const req = ctx.switchToHttp().getRequest<RequestWithAudit>()
    if (!req.adminAudit) req.adminAudit = {}
    return req.adminAudit
  },
)
