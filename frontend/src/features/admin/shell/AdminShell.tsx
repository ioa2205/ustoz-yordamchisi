'use client'

import type { ReactNode } from 'react'
import { AdminSocketProvider } from '../realtime/use-admin-socket'
import { AdminCommandPalette } from '../command-palette/AdminCommandPalette'
import { useCommandShortcuts } from '../command-palette/use-command-shortcuts'
import { AdminHeader } from './AdminHeader'
import { AdminSidebar } from './AdminSidebar'
import { adminAccentStyle } from './admin-accent'

/**
 * Admin route-group shell: warm-gray background, red-accent scope, sticky header
 * with the ⌘K trigger, permission-filtered sidebar, and the single `/admin`
 * socket connection. The impersonation banner is mounted at the ROOT layout so
 * it spans the public app too.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  useCommandShortcuts()

  return (
    <AdminSocketProvider>
      <div
        style={adminAccentStyle}
        className="min-h-screen bg-zinc-50 text-foreground dark:bg-zinc-950"
      >
        <AdminHeader />
        <div className="flex">
          <AdminSidebar />
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
      <AdminCommandPalette />
    </AdminSocketProvider>
  )
}
