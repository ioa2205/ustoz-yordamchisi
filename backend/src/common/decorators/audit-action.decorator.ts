import { SetMetadata } from '@nestjs/common'

export const AUDIT_ACTION_KEY = 'admin:auditAction'

/**
 * Marks an admin route as audit-logged. The `AuditInterceptor` writes exactly
 * one immutable `AdminAuditLog` row on a successful response (`action`) and one
 * `${action}.failed` row when the handler throws.
 *
 * Every admin route must carry either `@AuditAction(...)` or `@NoAudit(...)`;
 * `AdminModule.onModuleInit` fails fatally at startup otherwise.
 */
export const AuditAction = (action: string): MethodDecorator =>
  SetMetadata(AUDIT_ACTION_KEY, action)
