import type { AuthUser } from '../common/types/auth.types.js'
import type { TenantScope } from './rls-context.types.js'
import { MINISTRY_SCOPE_ROLES } from './rls-context.types.js'

/**
 * Pure function: derives the RLS {@link TenantScope} from the authenticated
 * user's role and scope fields. Called by {@link RlsContextService} and by
 * tests that need to build a scope without going through the DI container.
 *
 * Decision table:
 *  - MINISTRY_SCOPE_ROLES (ministry/global
 *    admins + SUPPORT/OPS/SECURITY/
 *    PRODUCT_VIEWER)                     → ministry (all rows)
 *  - REGION_ADMIN  with regionId         → region   (rows in that region tree)
 *  - Everything else (TEACHER, STUDENT,
 *    SCHOOL_ADMIN, etc.)                 → school   (rows in user.schoolId only)
 *
 * If a school-scoped user has no schoolId, the scope is still 'school' with a
 * null schoolId — the RLS policy will return zero rows (safe default).
 */
export function resolveTenantScope(user: AuthUser): TenantScope {
  if (MINISTRY_SCOPE_ROLES.includes(user.role)) {
    return { scope: 'ministry', schoolId: null, regionId: null }
  }

  if (user.role === 'REGION_ADMIN' && user.regionId) {
    return { scope: 'region', schoolId: null, regionId: user.regionId }
  }

  // TEACHER, STUDENT, SCHOOL_ADMIN, and REGION_ADMIN without a regionId
  // (shouldn't happen, but safe).
  return { scope: 'school', schoolId: user.schoolId ?? null, regionId: null }
}
