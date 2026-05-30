'use client'

import { Bell, Menu, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, Tooltip, TooltipContent, TooltipTrigger, cn } from '@app/ui'
import { LocaleSwitcher } from './LocaleSwitcher'
import { ThemeControls } from './ThemeControls'
import { UserMenu } from './UserMenu'
import { useUiStore } from '@/stores/ui-store'
import { useUnreadNotificationsCount } from '@/lib/notifications/use-notifications'

export function TopBar({
  user,
  onMenu,
}: {
  user: {
    fullName?: string | null
    name?: string | null
    email?: string | null
    image?: string | null
  }
  onMenu: () => void
}) {
  const t = useTranslations('common')
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen)
  const setNotificationsDrawerOpen = useUiStore((s) => s.setNotificationsDrawerOpen)
  const { data: unread } = useUnreadNotificationsCount()
  const unreadCount = unread?.count ?? 0

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/90 px-page-x backdrop-blur">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        aria-label="Open navigation"
        onClick={onMenu}
      >
        <Menu className="size-5" />
      </Button>
      <button
        type="button"
        onClick={() => setCommandPaletteOpen(true)}
        className={cn(
          'relative hidden w-full max-w-md items-center gap-2 rounded-md border bg-background/60 px-3 text-sm text-muted-foreground transition-colors',
          'hover:border-accent-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          'md:flex h-9',
        )}
        aria-label={t('search')}
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="flex-1 text-left">{t('search')}</span>
        <kbd className="hidden rounded border bg-muted px-1.5 font-mono text-[10px] uppercase text-muted-foreground sm:inline">
          ⌘K
        </kbd>
      </button>
      <div className="ml-auto flex items-center gap-2">
        <LocaleSwitcher />
        <ThemeControls />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('notifications')}
              onClick={() => setNotificationsDrawerOpen(true)}
              className="relative"
            >
              <Bell className="size-4" />
              {unreadCount > 0 ? (
                <span
                  className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-600 px-1 text-[10px] font-medium text-white"
                  aria-label={`${unreadCount} unread`}
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : null}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('notifications')}</TooltipContent>
        </Tooltip>
        <UserMenu user={user} />
      </div>
    </header>
  )
}
