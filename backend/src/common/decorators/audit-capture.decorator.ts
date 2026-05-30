import { SetMetadata } from '@nestjs/common'

export type AuditCaptureMode = 'before' | 'after' | 'both' | 'none'

export const AUDIT_CAPTURE_KEY = 'admin:auditCapture'

/**
 * Companion to `@AuditAction` — controls which JSON snapshots the
 * `AuditInterceptor` persists. Defaults to `'both'` when omitted.
 *
 * - `before` is supplied by the handler through the `@AuditContext()` object
 *   (the interceptor cannot read pre-state generically).
 * - `after` falls back to the handler's response body when the handler does not
 *   set `ctx.after` explicitly.
 *
 * Both snapshots are PII-sanitized by `AuditService` before they touch the DB.
 */
export const AuditCapture = (mode: AuditCaptureMode): MethodDecorator =>
  SetMetadata(AUDIT_CAPTURE_KEY, mode)
