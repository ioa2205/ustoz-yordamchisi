import { SetMetadata } from '@nestjs/common'

export const NO_AUDIT_KEY = 'admin:noAudit'

/**
 * Explicitly opts an admin route out of audit logging. The `reason` argument is
 * mandatory and exists purely for human review — it documents why a route does
 * not need an audit trail (typically read-only `GET` endpoints).
 *
 * `AdminModule.onModuleInit` fails fatally at startup if an admin route has
 * neither `@AuditAction(...)` nor `@NoAudit(...)`.
 */
export const NoAudit = (reason: string): MethodDecorator => SetMetadata(NO_AUDIT_KEY, reason)
