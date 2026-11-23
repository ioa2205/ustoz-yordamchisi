import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { PrismaService } from '../../src/prisma/prisma.service.js'
import { resetDefaultSchoolCache } from '../../src/modules/auth/repositories/default-school.js'

/**
 * Per-test database reset.
 *
 * The suite runs serially (`singleFork`, `fileParallelism: false`) against one
 * shared Postgres, so isolation is achieved by truncating between tests rather
 * than by a transaction rollback. `resetDb` consolidates the ad-hoc
 * `purgeAuthState` / `purgeAdminState` cleanup into a single, table-complete
 * sweep:
 *
 *  - `TRUNCATE ... CASCADE` resolves FK dependency order for us, so new models
 *    never need to be hand-added to a delete sequence.
 *  - `TRUNCATE` (unlike `DELETE`) does not fire row-level triggers, so the
 *    append-only `BEFORE DELETE` trigger on `AdminAuditLog` (which raises
 *    P0001) is bypassed.
 *  - `RESTART IDENTITY` resets sequences so id/ordinal assertions stay
 *    deterministic across tests.
 *
 * Reference data populated by `prisma/seed.ts` (the permission catalogue, role
 * mappings, feature flags, system settings) is preserved — it is created once
 * at migrate/seed time and never re-synced within a single app lifetime, so
 * truncating it would silently break permission-gated specs.
 *
 * Per-schema isolation (one `?schema=test_<worker>` per worker via
 * `prisma migrate deploy`) is the documented upgrade path if the suite is ever
 * parallelised; it is intentionally not wired here because the current serial
 * model needs only `resetDb`.
 */
export const DEFAULT_PRESERVED_TABLES: readonly string[] = [
  '_prisma_migrations',
  'Permission',
  'RolePermission',
  'FeatureFlag',
  'SystemSetting',
]

let cachedTables: string[] | null = null

async function discoverTables(prisma: PrismaService): Promise<string[]> {
  if (cachedTables) return cachedTables
  const rows = await prisma.$queryRawUnsafe<{ tablename: string }[]>(
    `SELECT tablename FROM pg_tables WHERE schemaname = current_schema()`,
  )
  cachedTables = rows.map((r) => r.tablename)
  return cachedTables
}

export interface ResetDbOptions {
  /** Extra tables to keep beyond {@link DEFAULT_PRESERVED_TABLES}. */
  preserve?: readonly string[]
}

/**
 * Truncates every table in the current schema except seeded reference data.
 * Call from a `beforeEach` (or `afterEach`) to give each test a clean slate.
 *
 * Phase 2 note: sets `app.scope = 'ministry'` on the connection so RLS
 * policies allow full visibility. This `SET` (without LOCAL) persists for the
 * connection lifetime — appropriate for non-pooled test connections.
 */
export async function resetDb(
  app: NestFastifyApplication,
  options: ResetDbOptions = {},
): Promise<void> {
  const prisma = app.get(PrismaService)

  // Phase 2: ensure the connection has ministry-level RLS visibility before
  // any TRUNCATE (which may cascade into RLS-protected tables).
  await prisma.$executeRawUnsafe(`SET app.scope = 'ministry'`)

  // TRUNCATE removes the default school; the next sign-up must recreate it.
  resetDefaultSchoolCache()

  const preserved = new Set([...DEFAULT_PRESERVED_TABLES, ...(options.preserve ?? [])])
  const tables = (await discoverTables(prisma)).filter((t) => !preserved.has(t))
  if (tables.length === 0) return
  const quoted = tables.map((t) => `"${t}"`).join(', ')
  const sql = `TRUNCATE TABLE ${quoted} RESTART IDENTITY CASCADE`
  // Under `WORKER_MODE=both` an in-process BullMQ job (risk recompute, export,
  // …) from a prior test may still be mid-transaction. TRUNCATE needs ACCESS
  // EXCLUSIVE locks and can briefly deadlock (Postgres 40P01) against it. Retry
  // with a short backoff so the reset is deterministic rather than flaky.
  for (let attempt = 1; ; attempt++) {
    try {
      await prisma.$executeRawUnsafe(sql)
      return
    } catch (err) {
      const message = String((err as Error)?.message ?? '')
      const retriable = message.includes('deadlock') || message.includes('40P01')
      if (attempt >= 5 || !retriable) throw err
      await new Promise((resolve) => setTimeout(resolve, 100 * attempt))
    }
  }
}

/** Convenience accessor mirroring the other helpers' style. */
export function getTestPrisma(app: NestFastifyApplication): PrismaService {
  return app.get(PrismaService)
}

/** Test-only: forget the cached table list (e.g. after a schema change). */
export function __resetTableCache(): void {
  cachedTables = null
}
