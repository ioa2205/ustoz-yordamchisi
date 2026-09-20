import type { Role } from '@prisma/client'

/**
 * Phase 2 RLS scope level. Determines which rows are visible within a
 * Postgres RLS policy via `SET LOCAL app.scope = '<level>'`.
 *
 *  - `school`   → rows where `schoolId` matches `app.current_school_id`
 *  - `region`   → rows whose school is in the region (or child districts)
 *  - `ministry` → all rows (no filter)
 */
export type ScopeLevel = 'school' | 'region' | 'ministry'

/**
 * The tenant scope for a single request. Derived from the authenticated user's
 * role + schoolId/regionId by {@link resolveTenantScope}.
 */
export interface TenantScope {
  scope: ScopeLevel
  /** Non-null for `school` scope. CUID of the user's school. */
  schoolId: string | null
  /** Non-null for `region` scope. CUID of the admin's region. */
  regionId: string | null
}

/**
 * Roles that receive ministry-level (all-schools) visibility in RLS policies.
 *
 * Phase 3: this replaces the old `canBypassOwnership` shortcut. Those roles do
 * not "skip the check" any more — they resolve to an explicit ministry scope,
 * so their reads are still mediated by an RLS policy and still produce an
 * audit trail (see `TenantScopeInterceptor`).
 *
 * The global staff roles (SUPPORT, OPS, SECURITY, PRODUCT_VIEWER) are included
 * because they have no `schoolId` of their own; without ministry scope they
 * would resolve to a school scope with no school and see nothing, breaking the
 * existing support and ops surfaces.
 */
export const MINISTRY_SCOPE_ROLES: readonly Role[] = [
  'MINISTRY_ADMIN',
  'SUPERADMIN',
  'ADMIN',
  'SUPPORT',
  'OPS',
  'SECURITY',
  'PRODUCT_VIEWER',
] as const
