'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Menu } from 'lucide-react'
import {
  ScrollArea,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  cn,
} from '@app/ui'
import { adminNavFlat } from '../config/navigation'
import { useAdminPermissions } from '../auth/use-admin-permissions'
import { AdminNavList } from './AdminNavList'

/** Primary destinations surfaced directly on the bottom bar (rest live in "More"). */
const PRIMARY_KEYS = ['overview', 'users', 'audit'] as const

/**
 * Mobile (< lg) admin navigation: a glass bottom tab bar with the primary
 * destinations + a "More" button that opens the full grouped nav in a drawer.
 * Honours the iOS home-indicator safe area and keeps every tap target ≥ 44px.
 */
export function AdminMobileNav() {
  const pathname = usePathname()
  const t = useTranslations('admin')
  const { can } = useAdminPermissions()
  const [moreOpen, setMoreOpen] = useState(false)

  const primary = PRIMARY_KEYS.map((k) => adminNavFlat.find((i) => i.key === k))
    .filter((i): i is NonNullable<typeof i> => Boolean(i))
    .filter((i) => !i.permission || can(i.permission))

  return (
    <>
      <nav
        aria-label={t('nav.sidebarLabel')}
        className="glass-chrome fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-border/70 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {primary.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(item.href + '/')
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-[3.5rem] flex-1 flex-col items-center justify-center gap-1 py-2 text-[0.65rem] font-medium',
                active ? 'text-accent-700 dark:text-accent-200' : 'text-muted-foreground',
              )}
            >
              <span
                className={cn(
                  'flex h-8 w-12 items-center justify-center rounded-full transition-colors',
                  active && 'bg-accent-100',
                )}
              >
                <item.icon className="size-[1.125rem]" aria-hidden />
              </span>
              <span className="truncate">{t(`nav.${item.key}`)}</span>
            </Link>
          )
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex min-h-[3.5rem] flex-1 flex-col items-center justify-center gap-1 py-2 text-[0.65rem] font-medium text-muted-foreground"
        >
          <span className="flex h-8 w-12 items-center justify-center rounded-full">
            <Menu className="size-[1.125rem]" aria-hidden />
          </span>
          <span>{t('shell.more')}</span>
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="left" className="w-[19rem] max-w-[85vw] gap-0 p-0">
          <SheetHeader className="border-b p-4">
            <SheetTitle className="font-mono text-xs uppercase tracking-[0.14em]">
              {t('shell.adminPill')}
            </SheetTitle>
          </SheetHeader>
          <ScrollArea className="h-[calc(100dvh-4rem)] px-3 py-4">
            <AdminNavList onNavigate={() => setMoreOpen(false)} />
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </>
  )
}
