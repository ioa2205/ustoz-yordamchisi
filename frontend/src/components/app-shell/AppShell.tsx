'use client'

import { useMemo, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { useHotkeys } from 'react-hotkeys-hook'
import { TooltipProvider, cn } from '@app/ui'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { BottomTabBar } from './BottomTabBar'
import { useUiStore } from '@/stores/ui-store'
import { CommandPalette } from '@/components/command/CommandPalette'
import { NotificationsDrawer } from '@/components/notifications/NotificationsDrawer'
import { ScribeProvider } from '@/features/scribe/ScribeProvider'
import { ClassScribeWidget } from '@/features/scribe/ClassScribeWidget'

export function AppShell({
  children,
  user,
}: {
  children: ReactNode
  user: {
    fullName?: string | null
    name?: string | null
    email?: string | null
    image?: string | null
  }
}) {
  const pathname = usePathname()
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen)
  const crumbs = useMemo(
    () =>
      pathname
        .split('/')
        .filter(Boolean)
        .map((part) => part.replace(/-/g, ' ')),
    [pathname],
  )

  useHotkeys(
    'mod+k',
    (event) => {
      event.preventDefault()
      setCommandPaletteOpen(true)
    },
    { enableOnFormTags: true, enableOnContentEditable: true },
    [setCommandPaletteOpen],
  )

  return (
    <TooltipProvider delayDuration={200}>
      <ScribeProvider>
        <div className="flex min-h-screen bg-background">
          {/* Desktop rail (≥ lg): a sticky, full-height glass column. Below lg it
              is hidden and the glass bottom tab bar takes over. */}
          <div className="sticky top-0 hidden h-screen shrink-0 self-start lg:block">
            <Sidebar />
          </div>
          <div className="relative flex min-w-0 flex-1 flex-col">
            {/* Faint studio atmosphere: a single soft accent bloom dissolving into
                the canvas, echoing the marketing pages. Purely decorative — and it
                reads through the glass chrome. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-80 bg-[radial-gradient(60%_100%_at_85%_-10%,hsl(var(--accent)/0.07),transparent_70%)]"
            />
            <TopBar user={user} />
            {crumbs.length > 1 ? (
              <nav
                aria-label="Breadcrumb"
                className="relative z-0 border-b border-border/70 px-page-x py-2.5"
              >
                <ol className="flex items-center gap-2 font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">
                  {crumbs.map((crumb, i) => {
                    const last = i === crumbs.length - 1
                    return (
                      <li key={`${crumb}-${i}`} className="flex min-w-0 items-center gap-2">
                        {i > 0 ? <span aria-hidden="true" className="text-border">/</span> : null}
                        <span className={cn('truncate', last && 'text-foreground')}>{crumb}</span>
                      </li>
                    )
                  })}
                </ol>
              </nav>
            ) : null}
            {/* Bottom padding below lg clears the fixed glass tab bar (+ safe area). */}
            <main className="relative z-0 min-w-0 flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
              {children}
            </main>
          </div>
        </div>
        <BottomTabBar />
        <CommandPalette />
        <NotificationsDrawer />
        <ClassScribeWidget />
      </ScribeProvider>
    </TooltipProvider>
  )
}
