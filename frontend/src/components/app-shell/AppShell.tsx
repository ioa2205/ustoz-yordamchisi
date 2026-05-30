'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import { useHotkeys } from 'react-hotkeys-hook'
import { TooltipProvider, Sheet, SheetContent, SheetTitle, SheetTrigger } from '@app/ui'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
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
  const [mobileOpen, setMobileOpen] = useState(false)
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
        <div className="hidden lg:block">
          <Sidebar />
        </div>
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger className="sr-only">Open navigation</SheetTrigger>
          <SheetContent side="left" className="w-shell-sidebar p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar user={user} onMenu={() => setMobileOpen(true)} />
          <div className="border-b bg-background px-page-x py-2">
            <nav className="flex items-center gap-1 text-xs capitalize text-muted-foreground" aria-label="Breadcrumb">
              <span>app</span>
              {crumbs.map((crumb) => (
                <span key={crumb} className="flex items-center gap-1">
                  <ChevronRight className="size-3" />
                  <span>{crumb}</span>
                </span>
              ))}
            </nav>
          </div>
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
      <CommandPalette />
      <NotificationsDrawer />
      <ClassScribeWidget />
      </ScribeProvider>
    </TooltipProvider>
  )
}
