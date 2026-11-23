'use client'

import type { ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { BottomBar } from './BottomBar'
import { type ShellUser } from './AccountMenu'
import { Hub, type HubProps } from './hub/Hub'
import type { NotificationsViewProps } from './NotificationsPopover'
import { ScribeDock } from './ScribeDock'
import { TopBar } from './TopBar'

export interface DeskChromeProps {
  user: ShellUser
  children: ReactNode
  hub: HubProps
  notifications: NotificationsViewProps
  onFind: () => void
  onCreate: () => void
  /** Overrides the current path (previews show "Today" as current). */
  activePath?: string | undefined
  /** Holds the account menu open (previews). */
  accountOpen?: boolean | undefined
  onAccountOpenChange?: ((open: boolean) => void) | undefined
}

/**
 * Everything around a page, from props only: the skip link, the top bar, the
 * page, the phone bottom bar, the hub and the recorder. `DeskShell` feeds it
 * from the hooks; previews feed it fixtures.
 */
export function DeskChrome({
  user,
  children,
  hub,
  notifications,
  onFind,
  onCreate,
  activePath,
  accountOpen,
  onAccountOpenChange,
}: DeskChromeProps) {
  const t = useTranslations('app.shell')
  const livePath = usePathname()
  const pathname = activePath ?? livePath ?? ''

  return (
    <>
      <a href="#main" className="yd-skip">
        {t('skip')}
      </a>
      <TopBar
        user={user}
        pathname={pathname}
        notifications={notifications}
        accountOpen={accountOpen}
        onAccountOpenChange={onAccountOpenChange}
        onFind={onFind}
        onCreate={onCreate}
      />
      <main id="main" className="yd-main" tabIndex={-1}>
        {children}
      </main>
      <BottomBar pathname={pathname} onCreate={onCreate} />
      <Hub {...hub} />
      <ScribeDock />
    </>
  )
}
