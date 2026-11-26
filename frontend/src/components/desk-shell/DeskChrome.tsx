'use client'

import { memo, useEffect, useState, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { isFocusPath } from '@/lib/routes'
import { useAssistantStore } from './assistant/assistant-store'
import { BottomBar as BottomBarPart } from './BottomBar'
import { type ShellUser } from './AccountMenu'
import type { HubProps } from './hub/Hub'
import type { NotificationsViewProps } from './NotificationsPopover'
import { RecorderDock } from './RecorderDock'
import { TopBar as TopBarPart } from './TopBar'

// The bars re-render only when their own props change, not each time a query
// in the shell lands (P15: total blocking time).
const TopBar = memo(TopBarPart)
const BottomBar = memo(BottomBarPart)

const Hub = dynamic(() => import('./hub/Hub').then((m) => m.Hub), { ssr: false })
const AssistantDrawer = dynamic(() => import('./assistant/AssistantDrawer').then((m) => m.AssistantDrawer), {
  ssr: false,
})

function LazyAssistantDrawer() {
  const open = useAssistantStore((state) => state.open)
  const [opened, setOpened] = useState(false)

  useEffect(() => {
    if (open) setOpened(true)
  }, [open])

  // Keep the conversation in memory across close and reopen.
  return open || opened ? <AssistantDrawer /> : null
}

export interface DeskChromeProps {
  user: ShellUser
  children: ReactNode
  hub?: HubProps | undefined
  hubSlot?: ReactNode | undefined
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
  hubSlot,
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
      {hubSlot ?? (hub?.open ? <Hub {...hub} /> : null)}
      {assistant === undefined ? <LazyAssistantDrawer /> : assistant}
      <RecorderDock />
    </>
  )
}
