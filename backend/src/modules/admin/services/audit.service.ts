import { Injectable, Logger } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../../../prisma/prisma.service.js'

export interface AuditLogInput {
  adminId: string
  action: string
  targetType?: string | undefined
  targetId?: string | undefined
  before?: unknown
  after?: unknown
  reason?: string | undefined
  impersonating?: string | undefined
  requestId: string
  ipAddress?: string | undefined
  userAgent?: string | undefined
}

const REDACTED = '[redacted]'

/** Object keys (any nesting) whose values are always redacted. */
const SENSITIVE_KEY = /password|token|secret|otp|codehash|pepper|cookie|authorization/i

/** Exact (case-insensitive) key names redacted even though they look benign. */
const EXACT_SENSITIVE_KEYS = new Set(['email', 'phone', 'phonee164', 'ipaddress'])

/** A raw R2 object key (e.g. `private/scribe/<id>/chunk-0.webm`) — never stored. */
const R2_KEY = /^(private|public)\/[\w./-]{4,}$/

const MAX_DEPTH = 8

/**
 * Append-only writer for `AdminAuditLog`. The table is immutable at the DB level
 * (Postgres triggers reject UPDATE/DELETE); this service exposes only `log()`.
 *
 * `before`/`after` are deep-sanitized before they touch the DB: known PII keys
 * (`password*`, `*token*`, `email`, `phoneE164`, …) and raw R2 object keys are
 * redacted. A PII leak into the audit log would be the worst incident class the
 * system has — sanitization is mandatory and not opt-out.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name)

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Write a single audit row. Never throws — a failed audit write is logged
   * (and forwarded to Sentry by the global logger transport) but must not break
   * the user-facing request. CI tests assert the row IS written when expected.
   */
  async log(input: AuditLogInput): Promise<void> {
    try {
      await this.prisma.adminAuditLog.create({
        data: {
          adminId: input.adminId,
          action: input.action,
          targetType: input.targetType ?? null,
          targetId: input.targetId ?? null,
          before: this.prepare(input.before),
          after: this.prepare(input.after),
          reason: input.reason ?? null,
          impersonating: input.impersonating ?? null,
          requestId: input.requestId || 'unknown',
          ipAddress: input.ipAddress || 'unknown',
          userAgent: input.userAgent || 'unknown',
        },
      })
    } catch (err) {
      this.logger.error(
        { err: err instanceof Error ? err.message : String(err), action: input.action },
        'AdminAuditLog write failed',
      )
    }
  }

  /** JSON-clone → sanitize → coerce to a Prisma JSON input value (or DB NULL). */
  private prepare(value: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
    if (value === undefined || value === null) return Prisma.DbNull
    let cloned: unknown
    try {
      // Roundtrip drops `undefined`, converts Date → ISO string, and surfaces
      // circular references as a throw we can swallow.
      cloned = JSON.parse(JSON.stringify(value))
    } catch {
      return { note: 'unserializable' }
    }
    if (cloned === undefined || cloned === null) return Prisma.DbNull
    return this.sanitize(cloned, 0) as Prisma.InputJsonValue
  }

  private sanitize(value: unknown, depth: number): unknown {
    if (depth > MAX_DEPTH) return REDACTED
    if (value === null) return null
    if (typeof value === 'string') return R2_KEY.test(value) ? REDACTED : value
    if (typeof value !== 'object') return value
    if (Array.isArray(value)) return value.map((item) => this.sanitize(item, depth + 1))

    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY.test(key) || EXACT_SENSITIVE_KEYS.has(key.toLowerCase())) {
        out[key] = REDACTED
      } else {
        out[key] = this.sanitize(val, depth + 1)
      }
    }
    return out
  }
}
