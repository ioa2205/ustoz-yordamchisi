'use client'

import Link from 'next/link'
import { ArrowLeft, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge, Button, cn } from '@app/ui'
import { useAdminCommandStore } from '../command-palette/store'
import { useAdminPermissions } from '../auth/use-admin-permissions'
import { useAdminSocket } from '../realtime/use-admin-socket'

export function AdminHeader() {
  const t = useTranslations('admin')
  const setOpen = useAdminCommandStore((s) => s.setOpen)
  const { role } = useAdminPermissions()
  const { connected } = useAdminSocket()

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/60 bg-background/80 px-4 backdrop-blur">
      <span className="rounded bg-red-600 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-white">
        {t('shell.adminPill')}
      </span>
      {role && (
        <Badge variant="outline" className="hidden sm:inline-flex">
          {t.has(`roles.${role}`) ? t(`roles.${role}`) : role}
        </Badge>
      )}

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ml-2 flex h-9 max-w-md flex-1 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm text-muted-foreground transition-colors hover:bg-accent-50/60"
      >
        <Search className="size-4" aria-hidden />
        <span className="truncate">{t('shell.searchTrigger')}</span>
        <kbd className="ml-auto hidden rounded border bg-muted px-1.5 text-[10px] font-medium sm:inline-block">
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
            connected ? 'bg-emerald-500' : 'bg-zinc-400',
          )}
          aria-hidden
        />
        <span className="hidden lg:inline">
          {connected ? t('shell.live') : t('shell.offline')}
        </span>
      </span>

      <Button asChild variant="ghost" size="sm">
        <Link href="/dashboard">
          <ArrowLeft className="mr-1 size-4" aria-hidden />
          <span className="hidden sm:inline">{t('shell.backToApp')}</span>
        </Link>
      </Button>
    </header>
  )
}
