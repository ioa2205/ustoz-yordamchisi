import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { auth } from '@/lib/auth'
import { isAdminRole } from '@/features/admin/api/types'
import { AdminShell } from '@/features/admin/shell/AdminShell'
import { routes } from '@/lib/routes'

/**
 * Admin route-group layout. Server-side gate: must be authenticated AND hold an
 * admin-tier role. Per-permission checks happen per page (PermissionGate / Can)
 * and on the backend. The middleware also guards `/admin/*`, but a layout gate
 * is defense-in-depth for direct RSC renders.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await auth()
  if (!session || session.error === 'RefreshFailed') {
    redirect('/login?next=/admin/overview')
  }
  if (!isAdminRole(session.user.role)) {
    redirect(routes.today())
  }
  return <AdminShell>{children}</AdminShell>
}
