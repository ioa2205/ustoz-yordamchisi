'use client'

import type { ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { isFocusPath } from '@/lib/routes'
import { AssistantDrawer } from './assistant/AssistantDrawer'
import { BottomBar } from './BottomBar'
import { type ShellUser } from './AccountMenu'
import { Hub, type HubProps } from './hub/Hub'
import type { NotificationsViewProps } from './NotificationsPopover'
import { RecorderDock } from './RecorderDock'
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
  /** Overrides the assistant trigger & drawer in previews (`null` hides default drawer). */
  assistant?: ReactNode | undefined
  assistantOpen?: boolean | undefined
  onAssistantToggle?: (() => void) | undefined
}

/**
 * Everything around a page, from props only: the skip link, the top bar, the
 * page, the phone bottom bar, the hub, the assistant drawer and the recorder.
 * `DeskShell` feeds it from the hooks; previews feed it fixtures.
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
  assistant,
  assistantOpen,
  onAssistantToggle,
}: DeskChromeProps) {
  const t = useTranslations('app.shell')
  const livePath = usePathname()
  const pathname = activePath ?? livePath ?? ''
  // The live lesson page draws its own bar, so the shell bars step aside.
  const focus = isFocusPath(pathname)

  return (
    <>
      <a href="#main" className="yd-skip">
        {t('skip')}
      </a>
      {focus ? null : (
        <TopBar
          user={user}
          pathname={pathname}
          notifications={notifications}
          accountOpen={accountOpen}
          onAccountOpenChange={onAccountOpenChange}
          assistantOpen={assistantOpen}
          onAssistantToggle={onAssistantToggle}
          onFind={onFind}
          onCreate={onCreate}
        />
      )}
      <main id="main" className="yd-main" tabIndex={-1} data-focus={focus ? '' : undefined}>
        {children}
      </main>
      {focus ? null : <BottomBar pathname={pathname} onCreate={onCreate} />}
      <Hub {...hub} />
      {assistant === undefined ? <AssistantDrawer /> : assistant}
      <RecorderDock />
    </>
  )
}
