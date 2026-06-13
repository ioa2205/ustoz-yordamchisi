'use client'

import type { ReactNode } from 'react'
import { AdminSocketProvider } from '../realtime/use-admin-socket'
import { AdminCommandPalette } from '../command-palette/AdminCommandPalette'
import { useCommandShortcuts } from '../command-palette/use-command-shortcuts'
import { AdminHeader } from './AdminHeader'
import { AdminSidebar } from './AdminSidebar'
import { AdminMobileNav } from './AdminMobileNav'
import { ADMIN_SCOPE_CLASS } from './admin-accent'

/**
 * Admin route-group shell (plan.md §10): the cool `.admin-scope` canvas + indigo
 * accent, a glass top bar with the ⌘K trigger, a glass sidebar rail on desktop, a
 * glass bottom tab bar on mobile, and the single `/admin` socket connection. The
 * impersonation banner is mounted at the ROOT layout so it spans the public app
 * too. `pb-20` on the main keeps page content clear of the mobile tab bar.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  useCommandShortcuts()

  return (
    <AdminSocketProvider>
      <div className={`${ADMIN_SCOPE_CLASS} min-h-screen bg-background text-foreground`}>
        <AdminHeader />
        <div className="flex">
          <AdminSidebar />
          <main className="min-w-0 flex-1 pb-20 lg:pb-0">{children}</main>
        </div>
        <AdminMobileNav />
      </div>
      <AdminCommandPalette />
    </AdminSocketProvider>
  )
}
