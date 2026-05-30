'use client'

import { useQuery } from '@tanstack/react-query'
import { qk } from '@/lib/query/keys'
import { adminApi } from '../api/client'
import type { AdminWhoami, PermissionKey, Role } from '../api/types'

export interface AdminPermissions {
  userId: string | null
  role: Role | null
  permissions: Set<string>
  isSuperadmin: boolean
  impersonating: AdminWhoami['impersonating']
  isLoading: boolean
  /** True if the current admin holds `perm` (SUPERADMIN holds everything). */
  can: (perm: PermissionKey) => boolean
}

/**
 * Reads the caller's effective role + permission set from `/admin/whoami`.
 * Cached 30s and revalidated on window focus so a grant given mid-session takes
 * effect without a reload. A 403 (non-admin) fails silently — the shell and
 * middleware already keep non-admins out.
 */
export function useAdminPermissions(): AdminPermissions {
  // Intentionally NOT gated on `useSession()` status. The shared API client's
  // auth middleware already awaits `getSession()` to attach the bearer (and a
  // 401 self-heals via the refresh middleware), so we can fire whoami on mount.
  // Gating on the session status caused a race: a *disabled* query reports
  // `isLoading: false` in TanStack Query v5, so on a hard navigation the gate
  // would see "not loading + not allowed" and bounce the admin to the overview
  // before whoami ever ran. Letting the query own its lifecycle fixes that.
  const query = useQuery({
    queryKey: qk.admin.whoami(),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: 1,
    queryFn: () => adminApi.whoami(),
    meta: { silentError: true },
  })

  const data = query.data
  const role = data?.role ?? null
  const isSuperadmin = role === 'SUPERADMIN'
  const permissions = new Set(data?.permissions ?? [])

  return {
    userId: data?.userId ?? null,
    role,
    permissions,
    isSuperadmin,
    impersonating: data?.impersonating ?? null,
    // Always-enabled query: `isLoading` is accurate (true on the first fetch,
    // false once settled), so PermissionGate skeletons until whoami resolves.
    isLoading: query.isLoading,
    can: (perm) => isSuperadmin || permissions.has(perm),
  }
}
