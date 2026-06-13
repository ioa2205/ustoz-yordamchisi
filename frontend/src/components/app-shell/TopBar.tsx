'use client'

import { Bell, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, Tooltip, TooltipContent, TooltipTrigger, cn } from '@app/ui'
import { LocaleSwitcher } from './LocaleSwitcher'
import { ThemeControls } from './ThemeControls'
import { UserMenu } from './UserMenu'
import { Brand } from './Brand'
import { useUiStore } from '@/stores/ui-store'
import { useUnreadNotificationsCount } from '@/lib/notifications/use-notifications'

/**
 * Glass top bar (§2.4). On ≥ lg the sidebar rail carries the brand + primary
 * nav, so the bar leads with the command/search field and trails with
 * locale / theme / notifications / account. Below lg the rail is replaced by
 * the bottom tab bar, so the bar shows the brand mark and a compact search
 * affordance; locale + theme move into the "More" sheet.
 */
export function TopBar({
  user,
}: {
  user: {
    fullName?: string | null
    name?: string | null
    email?: string | null
    image?: string | null
  }
}) {
  const t = useTranslations('common')
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen)
  const setNotificationsDrawerOpen = useUiStore((s) => s.setNotificationsDrawerOpen)
  const { data: unread } = useUnreadNotificationsCount()
  const unreadCount = unread?.count ?? 0

  return (
    <header className="glass-chrome sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border/70 px-page-x sm:gap-3">
      {/* Brand mark — only below lg, where the sidebar rail is absent. */}
      <Brand showWordmark={false} className="lg:hidden" />

      {/* Command/search — full pill on ≥ md, compact icon below. */}
      <button
        type="button"
        onClick={() => setCommandPaletteOpen(true)}
        className={cn(
          'relative hidden h-9 w-full max-w-md items-center gap-2 rounded-full border border-border/70 bg-foreground/[0.03] px-3.5 text-sm text-muted-foreground transition-colors',
          'hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          'md:flex',
        )}
        aria-label={t('search')}
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="flex-1 text-left">{t('search')}</span>
        <kbd className="hidden rounded border border-border/70 bg-background/60 px-1.5 font-mono text-[10px] uppercase text-muted-foreground sm:inline">
          ⌘K
        </kbd>
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="size-11 md:hidden"
        aria-label={t('search')}
        onClick={() => setCommandPaletteOpen(true)}
      >
        <Search className="size-5" />
      </Button>

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <div className="hidden items-center gap-1 sm:gap-2 lg:flex">
          <LocaleSwitcher />
          <ThemeControls />
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('notifications')}
              onClick={() => setNotificationsDrawerOpen(true)}
              className="relative size-11 sm:size-10"
            >
              <Bell className="size-5 sm:size-[1.125rem]" />
              {unreadCount > 0 ? (
                <span
                  className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-600 px-1 text-[10px] font-semibold text-white sm:right-1.5 sm:top-1.5"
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
