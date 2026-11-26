'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/desk/Button'
import { IconButton } from '@/components/desk/IconButton'
import { Kbd } from '@/components/desk/Kbd'
import { LogoMark } from '@/components/brand/LogoMark'
import { useHydrated } from '@/lib/use-hydrated'
import { isSettingsPath, routes, withinRoute } from '@/lib/routes'
import { AccountMenu, type ShellUser } from './AccountMenu'
import { AssistantButton } from './assistant/AssistantButton'
import { destinationOf, NavLinks } from './NavLinks'
import { NotificationsPopover, type NotificationsViewProps } from './NotificationsPopover'

/** The section a path belongs to, as the phone's top bar names it. */
function useSectionTitle(pathname: string): string {
  const t = useTranslations('app')
  const destination = destinationOf(pathname)
  if (destination) return t(`shell.nav.${destination}`)
  if (withinRoute(pathname, routes.live())) return t('hub.go.live')
  if (isSettingsPath(pathname)) return t('hub.go.settings')
  return 'Ustoz-Yordamchisi'
}

function useMac(): boolean {
  const hydrated = useHydrated()
  return hydrated && /Mac|iPhone|iPad/i.test(navigator.platform)
}

/**
 * Sticky bar, 64px (56px on phones). Four destinations on the left; Find,
 * `+ New`, the bell and the avatar on the right. No border: it picks up a
 * soft shadow once the page scrolls beneath it.
 */
export function TopBar({
  user,
  pathname,
  notifications,
  accountOpen,
  onAccountOpenChange,
  assistantOpen,
  onAssistantToggle,
  onFind,
  onCreate,
}: {
  user: ShellUser
  pathname: string
  notifications: NotificationsViewProps
  accountOpen?: boolean | undefined
  onAccountOpenChange?: ((open: boolean) => void) | undefined
  assistantOpen?: boolean | undefined
  onAssistantToggle?: (() => void) | undefined
  onFind: () => void
  onCreate: () => void
}) {
  const t = useTranslations('app.shell')
  const title = useSectionTitle(pathname)
  const mac = useMac()
  const bar = useRef<HTMLElement>(null)

  useEffect(() => {
    const onScroll = () => {
      bar.current?.setAttribute('data-stuck', window.scrollY > 4 ? 'true' : 'false')
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header ref={bar} className="yd-top" data-stuck="false">
      <Link href={routes.today()} prefetch={false} className="yd-top-logo" aria-label="Ustoz-Yordamchisi">
        <LogoMark size={28} />
      </Link>
      <p className="yd-top-title">{title}</p>
      <NavLinks pathname={pathname} />

      <div className="yd-top-end">
        <button
          type="button"
          className="yd-find"
          aria-haspopup="dialog"
          aria-keyshortcuts="Meta+K Control+K"
          onClick={onFind}
        >
          <Search size={17} strokeWidth={1.75} aria-hidden="true" />
          <span>{t('find')}</span>
          <Kbd>{mac ? '⌘K' : 'Ctrl K'}</Kbd>
        </button>
        <IconButton
          className="yd-find-icon"
          label={t('findLabel')}
          icon={<Search size={20} strokeWidth={1.75} />}
          aria-haspopup="dialog"
          aria-keyshortcuts="Meta+K Control+K"
          onClick={onFind}
        />
        <AssistantButton open={assistantOpen} onClick={onAssistantToggle} />
        <Button
          className="yd-new"
          tone="primary"
          size="sm"
          icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
          aria-haspopup="dialog"
          onClick={onCreate}
        >
          {t('new')}
        </Button>
        <IconButton
          className="yd-new-icon"
          tone="primary"
          label={t('new')}
          icon={<Plus size={18} strokeWidth={2} />}
          aria-haspopup="dialog"
          onClick={onCreate}
        />
        <NotificationsPopover {...notifications} />
        <AccountMenu user={user} open={accountOpen} onOpenChange={onAccountOpenChange} />
      </div>
    </header>
  )
}
