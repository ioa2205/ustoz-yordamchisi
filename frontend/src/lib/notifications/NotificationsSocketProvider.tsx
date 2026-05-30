'use client'

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSession } from 'next-auth/react'
import { io, type Socket } from 'socket.io-client'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@app/ui'
import type { NotificationItem } from '@app/types'
import { env } from '../env'
import { qk } from '../query/keys'
import { api, call } from '../api/client'

interface NotificationsSocketContextValue {
  socket: Socket | null
  connected: boolean
}

const NotificationsSocketContext = createContext<NotificationsSocketContextValue>({
  socket: null,
  connected: false,
})

export function NotificationsSocketProvider({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession()
  const [socket, setSocket] = useState<Socket | null>(null)
  const [connected, setConnected] = useState(false)
  const queryClient = useQueryClient()
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (status !== 'authenticated' || !session?.accessToken) return
    let cancelled = false
    let activeSocket: Socket | null = null

    async function connect(): Promise<void> {
      try {
        const data = await call(
          api.POST('/auth/socket-token', {
            headers: { authorization: `Bearer ${session?.accessToken ?? ''}` },
          }),
        )
        if (cancelled) return

        const s = io(`${env.apiBaseUrl().replace(/\/api\/v1$/, '')}/notifications`, {
          auth: { token: data.token },
          transports: ['websocket'],
          reconnection: true,
        })
        activeSocket = s
        setSocket(s)

        s.on('connect', () => setConnected(true))
        s.on('disconnect', () => setConnected(false))
        s.on('connect_error', (err: Error & { data?: { code?: string } }) => {
          if (err?.data?.code === 'TOKEN_EXPIRED') {
            s.disconnect()
            if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
            reconnectTimer.current = setTimeout(() => void connect(), 500)
          }
        })
        s.on('notification:new', (_payload: { notification: NotificationItem }) => {
          queryClient.invalidateQueries({ queryKey: qk.notifications.list() })
          queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] })
        })
        s.on('notification:read', () => {
          queryClient.invalidateQueries({ queryKey: qk.notifications.list() })
          queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] })
        })
        s.on('notification:read-all', () => {
          queryClient.invalidateQueries({ queryKey: qk.notifications.list() })
          queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] })
        })
        // A finished ClassScribe summary lands as a notification. Refresh the
        // bell badge and nudge the teacher; the drawer routes to the session's
        // summaries page via the notification's `payload.href` on click.
        s.on('summaryReady', (payload: { sessionId?: string; href?: string; title?: string }) => {
          queryClient.invalidateQueries({ queryKey: qk.notifications.list() })
          queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] })
          toast.success(payload?.title ?? 'Lesson summary is ready', {
            action: payload?.href
              ? { label: 'View', onClick: () => window.location.assign(payload.href!) }
              : undefined,
          })
        })
      } catch {
        // Polling fallback in useNotifications handles this.
      }
    }

    void connect()
    return () => {
      cancelled = true
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      activeSocket?.disconnect()
      setSocket(null)
      setConnected(false)
    }
  }, [status, session?.accessToken, queryClient])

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

export function useNotificationsSocket(): NotificationsSocketContextValue {
  return useContext(NotificationsSocketContext)
}
