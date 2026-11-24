'use client'

import '@/styles/desk-tokens.css'
import '@/styles/desk-kit.css'
import '@/styles/desk-shell.css'
import '@/styles/desk-assistant.css'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { useHotkeys } from 'react-hotkeys-hook'
import { ConfirmProvider, TooltipProvider } from '@/components/desk'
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
import { useSearchResults } from './hub/useSearchResults'

/**
 * The signed-in app's frame (§10 P5). Provider order matches the old shell:
 * tooltips, the recorder's provider, the desk confirm dialog, then the `.yd`
 * root. It owns the hooks (search, notifications, ⌘K) and hands `DeskChrome`
 * plain props.
 */
export function DeskShell({ user, children }: { user: ShellUser; children: ReactNode }) {
  const pathname = usePathname()

  // The hub: ⌘K and the Find pill ask through the store; `+ New`, the phone
  // centre button, and Today's ask box open it in create mode.
  const hubOpen = useUiStore((state) => state.commandPaletteOpen)
  const hubSeed = useUiStore((state) => state.commandPaletteSeed)
  const hubMode = useUiStore((state) => state.commandPaletteMode)
  const setHubOpen = useUiStore((state) => state.setCommandPaletteOpen)
  const [query, setQuery] = useState('')
  const results = useSearchResults(query, hubOpen)

  useEffect(() => {
    if (hubOpen) setQuery(hubSeed)
  }, [hubOpen, hubSeed])

  const closeHub = () => {
    setHubOpen(false, '', 'find')
    setQuery('')
  }

  useHotkeys(
    'mod+k',
    (event) => {
      event.preventDefault()
      setHubOpen(true, '', 'find')
    },
    { preventDefault: true, enableOnFormTags: true, enableOnContentEditable: true },
    [setHubOpen],
  )

  useHotkeys(
    'mod+j',
    (event) => {
      event.preventDefault()
      if (useUiStore.getState().commandPaletteOpen) {
        setHubOpen(false, '', 'find')
        setQuery('')
      }
      const assistant = useAssistantStore.getState()
      assistant.setOpen(!assistant.open)
    },
    { preventDefault: true, enableOnFormTags: true, enableOnContentEditable: true },
    [setHubOpen],
  )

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

  return (
    <TooltipProvider delayDuration={200}>
      <ScribeProvider>
        <ConfirmProvider>
          <div className="yd yd-shell">
            <DeskChrome
              user={user}
              hub={{
                open: hubOpen,
                mode: hubMode,
                query,
                results,
                onQueryChange: setQuery,
                onOpenChange: (open) => (open ? setHubOpen(true, query, hubMode) : closeHub()),
                onAskAssistant: (text) => useAssistantStore.getState().setOpen(true, text),
              }}
              notifications={{
                open: notesOpen,
                onOpenChange: setNotesOpen,
                notices,
                unreadCount: list.data?.unreadCount ?? unread.data?.count ?? 0,
                status: list.isLoading ? 'loading' : list.isError && !list.data ? 'error' : 'ready',
                onRetry: () => void list.refetch(),
                onRead: (id) => markRead.mutate({ id }),
                onMarkAll: () => markAll.mutate(),
                markingAll: markAll.isPending,
              }}
              onFind={() => {
                setHubOpen(true, '', 'find')
              }}
              onCreate={() => {
                setHubOpen(true, '', 'create')
              }}
            >
              {children}
            </DeskChrome>
          </div>
        </ConfirmProvider>
      </ScribeProvider>
    </TooltipProvider>
  )
}
