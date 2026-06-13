'use client'

import { ScrollArea } from '@app/ui'
import { AdminNavList } from './AdminNavList'

/**
 * Desktop (≥ lg) admin navigation rail. A Liquid Glass chrome surface (§2.4)
 * flush to the left edge with a hairline right border — the cool admin canvas
 * reads through the blur. Below lg the rail is hidden and the glass bottom tab
 * bar ({@link AdminMobileNav}) takes over.
 */
export function AdminSidebar() {
  return (
    <aside className="glass-chrome sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 border-r border-border/70 lg:block">
      <ScrollArea className="h-full px-3 py-4">
        <AdminNavList />
      </ScrollArea>
    </aside>
  )
}
