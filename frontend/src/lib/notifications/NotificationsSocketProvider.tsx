'use client'

import { createContext, useMemo, useRef, type ReactNode } from 'react'
import type { Socket } from 'socket.io-client'
import { useQueryClient } from '@tanstack/react-query'
import type { NotificationItem } from '@app/types'
import { useNamespaceSocket } from '../realtime/useNamespaceSocket'

interface NotificationsSocketContextValue {
  socket: Socket | null
  connected: boolean
}

const NotificationsSocketContext = createContext<NotificationsSocketContextValue>({
  socket: null,
  connected: false,
})

export function NotificationsSocketProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const connectedBefore = useRef(false)

  const invalidateNotifications = () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] })
    queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] })
  }

  const { socket, connected } = useNamespaceSocket({
    namespace: 'notifications',
    defer: true,
    onConnect: () => {
      if (connectedBefore.current) invalidateNotifications()
      connectedBefore.current = true
    },
    registerHandlers: (s) => {
      s.on('notification:new', (_payload: { notification: NotificationItem }) => {
        invalidateNotifications()
      })
      s.on('notification:read', invalidateNotifications)
      s.on('notification:read-all', invalidateNotifications)
      // A finished ClassScribe summary lands as a notification. Refresh the bell
      // badge and nudge the teacher; the drawer routes to the session's
      // summaries page via the notification's `payload.href` on click.
      s.on('summaryReady', (payload: { sessionId?: string; href?: string; title?: string }) => {
        invalidateNotifications()
        void import('@app/ui/toast').then(({ toast }) => {
          toast.success(payload?.title ?? 'Lesson summary is ready', {
            action: payload?.href
              ? { label: 'View', onClick: () => window.location.assign(payload.href!) }
              : undefined,
          })
        })
      })
    },
  })

  const value = useMemo<NotificationsSocketContextValue>(
    () => ({ socket, connected }),
    [socket, connected],
  )

  return (
    <NotificationsSocketContext.Provider value={value}>
      {children}
    </NotificationsSocketContext.Provider>
  )
}
