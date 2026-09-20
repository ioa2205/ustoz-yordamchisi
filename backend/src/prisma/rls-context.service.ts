import { Injectable, Logger } from '@nestjs/common'
import type { PrismaClient } from '@prisma/client'
import { PrismaConnection } from './prisma.connection.js'
import type { TenantScope } from './rls-context.types.js'

/**
 * The subset of PrismaClient exposed inside an RLS-scoped transaction.
 * Callers use this instead of `PrismaService` for any query that touches
 * tenant data — the transaction guarantees the RLS GUCs are active.
 */
export type RlsTransactionClient = Parameters<
  Parameters<PrismaClient['$transaction']>[0]
>[0]

// CUID pattern: lowercase alphanumeric, 20-30 chars. Used as a defense-in-depth
// check before interpolating IDs into SET LOCAL statements.
const CUID_RE = /^[a-z0-9_-]{5,60}$/

/**
 * Request-scoped tenant isolation via Postgres Row-Level Security.
 *
 * Usage:
 * ```ts
 * const scope = resolveTenantScope(user)
 * const students = await this.rls.withTenantScope(scope, (tx) =>
 *   tx.student.findMany()
 * )
 * ```
 *
 * Internally, this opens an interactive Prisma transaction and runs
 * `SET LOCAL app.current_school_id = …` (and sibling GUCs) before handing
 * the transaction client to the callback. The `SET LOCAL` is scoped to the
 * transaction — it is automatically reset on `COMMIT` or `ROLLBACK`, so it
 * never leaks to another request, even under connection pooling.
 *
 * **Security assumption** (surfaced per Karpathy constraint):
 *  - Prisma's interactive `$transaction` holds a single Postgres connection
 *    for the callback's lifetime. Verified against Prisma 6 docs + the
 *    project's Docker Compose (no PgBouncer in the path locally).
 *  - `SET LOCAL` is transaction-scoped, not session-scoped — safe even if
 *    PgBouncer runs in transaction-pooling mode (as in the Supabase config).
 */
@Injectable()
export class RlsContextService {
  private readonly logger = new Logger(RlsContextService.name)

  // The raw connection, never the tenant proxy: this service opens the
  // transactions the proxy dispatches onto, so going through it would recurse.
  constructor(private readonly prisma: PrismaConnection) {}

  /**
   * Execute `callback` inside a transaction with the RLS GUCs set for the
   * given scope. Every Prisma operation (including `$queryRaw`) inside the
   * callback sees only the rows permitted by the RLS policies.
   *
   * @throws if schoolId/regionId values fail the CUID safety check.
   */
  async withTenantScope<T>(
    scope: TenantScope,
    callback: (tx: RlsTransactionClient) => Promise<T>,
  ): Promise<T> {
    // Defense-in-depth: validate IDs before interpolation.
    if (scope.schoolId && !CUID_RE.test(scope.schoolId)) {
      throw new Error(`Invalid schoolId for RLS scope: ${scope.schoolId}`)
    }
    if (scope.regionId && !CUID_RE.test(scope.regionId)) {
      throw new Error(`Invalid regionId for RLS scope: ${scope.regionId}`)
    }

    return this.prisma.$transaction(async (tx) => {
      // SET LOCAL is scoped to this transaction — reset on COMMIT/ROLLBACK.
      // Order: scope first (so the policy can short-circuit on 'ministry').
      await tx.$executeRawUnsafe(
        `SET LOCAL app.scope = '${scope.scope}'`,
      )
      await tx.$executeRawUnsafe(
        `SET LOCAL app.current_school_id = '${scope.schoolId ?? ''}'`,
      )
      if (scope.regionId) {
        await tx.$executeRawUnsafe(
          `SET LOCAL app.current_region_id = '${scope.regionId}'`,
        )
      }

      return callback(tx)
    })
  }
}
