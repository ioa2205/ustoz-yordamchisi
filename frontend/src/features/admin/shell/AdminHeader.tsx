'use client'

import Link from 'next/link'
import { ArrowLeft, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge, Button, cn } from '@app/ui'
import { useAdminCommandStore } from '../command-palette/store'
import { useAdminPermissions } from '../auth/use-admin-permissions'
import { useAdminSocket } from '../realtime/use-admin-socket'
import { routes } from '@/lib/routes'

/**
 * Sticky glass top bar for the operator console (§2.4). An indigo "Admin" pill
 * marks the scope, the role chip names who you are, the ⌘K field leads, and a
 * live/offline dot reports the `/admin` socket. Cooler and more utilitarian than
 * the teacher top bar, but the same Liquid Glass chrome.
 */
export function AdminHeader() {
  const t = useTranslations('admin')
  const setOpen = useAdminCommandStore((s) => s.setOpen)
  const { role } = useAdminPermissions()
  const { connected } = useAdminSocket()

  return (
    <header className="glass-chrome sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border/70 px-3 sm:gap-3 sm:px-4">
      <span className="inline-flex shrink-0 items-center rounded-md bg-accent px-2 py-0.5 font-mono text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-accent-foreground">
        {t('shell.adminPill')}
      </span>
      {role && (
        <Badge variant="outline" className="hidden font-normal sm:inline-flex">
          {t.has(`roles.${role}`) ? t(`roles.${role}`) : role}
        </Badge>
      )}

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ml-1 flex h-9 max-w-md flex-1 items-center gap-2 rounded-full border border-border/70 bg-foreground/[0.03] px-3.5 text-sm text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Search className="size-4" aria-hidden />
        <span className="truncate">{t('shell.searchTrigger')}</span>
        <kbd className="ml-auto hidden rounded border border-border/70 bg-background/60 px-1.5 font-mono text-[10px] uppercase text-muted-foreground sm:inline-block">
          ⌘K
        </kbd>
      </button>

      <span
        className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground"
        title={connected ? t('shell.live') : t('shell.offline')}
      >
        <span
          className={cn(
            'size-2 rounded-full',
            connected ? 'bg-success' : 'bg-muted-foreground/50',
          )}
          aria-hidden
        />
        <span className="hidden lg:inline">
          {connected ? t('shell.live') : t('shell.offline')}
        </span>
      </span>

      <Button asChild variant="ghost" size="sm" className="shrink-0">
        <Link href={routes.today()}>
          <ArrowLeft className="mr-1 size-4" aria-hidden />
          <span className="hidden sm:inline">{t('shell.backToApp')}</span>
        </Link>
      </Button>
    </header>
  )
}
