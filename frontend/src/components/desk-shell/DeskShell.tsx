'use client'

import '@/styles/desk-tokens.css'
import '@/styles/desk-kit.css'
import '@/styles/desk-shell.css'

import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { ConfirmProvider } from '@/components/desk/ConfirmProvider'
import { TooltipProvider } from '@/components/desk/Tooltip'
import { describeNotice } from '@/components/notifications/notice-model'
import { ScribeProvider } from '@/features/scribe/ScribeProvider'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationsCount,
} from '@/lib/notifications/use-notifications'
import { useUiStore } from '@/stores/ui-store'
import { useAssistantStore } from './assistant/assistant-store'
import type { ShellUser } from './AccountMenu'
import { DeskChrome } from './DeskChrome'
import type { NotificationsStatus } from './NotificationsPopover'

const ConnectedHub = dynamic(() => import('./hub/ConnectedHub').then((m) => m.ConnectedHub), {
  ssr: false,
})

/**
 * The signed-in app's frame (§10 P5). Provider order matches the old shell:
 * tooltips, the recorder's provider, the desk confirm dialog, then the `.yd`
 * root. It owns the hooks (notifications, ⌘K) and hands `DeskChrome`
 * plain props; search loads with the hub on first open.
 */
export function DeskShell({ user, children }: { user: ShellUser; children: ReactNode }) {
  const pathname = usePathname()

  // The hub: ⌘K and the Find pill ask through the store; `+ New`, the phone
  // centre button, and Today's ask box open it in create mode.
  const hubOpen = useUiStore((state) => state.commandPaletteOpen)
  const hubSeed = useUiStore((state) => state.commandPaletteSeed)
  const hubMode = useUiStore((state) => state.commandPaletteMode)
  const setHubOpen = useUiStore((state) => state.setCommandPaletteOpen)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'k') {
        event.preventDefault()
        setHubOpen(true, '', 'find')
      } else if (key === 'j') {
        event.preventDefault()
        if (useUiStore.getState().commandPaletteOpen) {
          setHubOpen(false, '', 'find')
        }
        const assistant = useAssistantStore.getState()
        assistant.setOpen(!assistant.open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setHubOpen])

  // Notifications: the count always, the list once the bell is open.
  const notesOpen = useUiStore((state) => state.notificationsDrawerOpen)
  const setNotesOpen = useUiStore((state) => state.setNotificationsDrawerOpen)
  const unread = useUnreadNotificationsCount()
  const list = useNotifications({ limit: 30 }, { enabled: notesOpen })
  const markRead = useMarkNotificationRead()
  const markAll = useMarkAllNotificationsRead()
  const notices = useMemo(() => (list.data?.items ?? []).map(describeNotice), [list.data])

  // Following a link closes whatever the bell opened.
  useEffect(() => {
    setNotesOpen(false)
  }, [pathname, setNotesOpen])

  // Stable props, so the memoised bars skip the renders that aren't theirs.
  const latest = useRef({ list, markRead, markAll })
  latest.current = { list, markRead, markAll }
  const noteActions = useMemo(
    () => ({
      onRetry: () => void latest.current.list.refetch(),
      onRead: (id: string) => latest.current.markRead.mutate({ id }),
      onMarkAll: () => latest.current.markAll.mutate(),
    }),
    [],
  )
  const unreadCount = list.data?.unreadCount ?? unread.data?.count ?? 0
  const notesStatus: NotificationsStatus = list.isLoading
    ? 'loading'
    : list.isError && !list.data
      ? 'error'
      : 'ready'
  const markingAll = markAll.isPending
  const notifications = useMemo(
    () => ({
      open: notesOpen,
      onOpenChange: setNotesOpen,
      notices,
      unreadCount,
      status: notesStatus,
      markingAll,
      ...noteActions,
    }),
    [notesOpen, setNotesOpen, notices, unreadCount, notesStatus, markingAll, noteActions],
  )
  const onFind = useCallback(() => setHubOpen(true, '', 'find'), [setHubOpen])
  const onCreate = useCallback(() => setHubOpen(true, '', 'create'), [setHubOpen])
  const onHubOpenChange = useCallback(
    (open: boolean) => setHubOpen(open, open ? hubSeed : '', open ? hubMode : 'find'),
    [setHubOpen, hubSeed, hubMode],
  )
  const onAskAssistant = useCallback(
    (text: string) => useAssistantStore.getState().setOpen(true, text),
    [],
  )

  return (
    <TooltipProvider delayDuration={200}>
      <ScribeProvider>
        <ConfirmProvider>
          <div className="yd yd-shell">
            <DeskChrome
              user={user}
              hubSlot={
                hubOpen ? (
                  <ConnectedHub
                    open={hubOpen}
                    mode={hubMode}
                    seed={hubSeed}
                    onOpenChange={onHubOpenChange}
                    onAskAssistant={onAskAssistant}
                  />
                ) : null
              }
              notifications={notifications}
              onFind={onFind}
              onCreate={onCreate}
            >
              {children}
            </DeskChrome>
          </div>
        </ConfirmProvider>
      </ScribeProvider>
    </TooltipProvider>
  )
}
