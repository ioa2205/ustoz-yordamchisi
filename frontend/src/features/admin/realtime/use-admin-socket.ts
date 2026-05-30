'use client'

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useSession } from 'next-auth/react'
import { io, type Socket } from 'socket.io-client'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@app/ui'
import { env } from '@/lib/env'
import { qk } from '@/lib/query/keys'
import { api, call } from '@/lib/api/client'
import type {
  AnomalyDetectedEvent,
  ExportProgressEvent,
  ImpersonationEndedEvent,
  ImpersonationStartedEvent,
} from '../api/types'

interface AdminSocketValue {
  socket: Socket | null
  connected: boolean
  /** Newest-first ring buffer of anomalies seen this session (for the live feed). */
  liveAnomalies: AnomalyDetectedEvent[]
}

const AdminSocketContext = createContext<AdminSocketValue>({
  socket: null,
  connected: false,
  liveAnomalies: [],
})

const MAX_LIVE_ANOMALIES = 50

/**
 * Single `/admin` namespace connection, established at admin-shell mount. Mirrors
 * the Phase-17 socket-token handshake (mint a short-lived scoped token rather
 * than reusing the bearer). The handshake requires `audit:read`; connection
 * silently no-ops for admins without it.
 *
 * On connect we join the `dashboard` and `impersonations` rooms. Per-export
 * progress rooms (`exports:<jobId>`) are joined on demand by the export modal
 * via the exposed `socket`.
 */
export function AdminSocketProvider({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession()
  const queryClient = useQueryClient()
  const [socket, setSocket] = useState<Socket | null>(null)
  const [connected, setConnected] = useState(false)
  const [liveAnomalies, setLiveAnomalies] = useState<AnomalyDetectedEvent[]>([])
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

        const s = io(`${env.apiBaseUrl().replace(/\/api\/v1$/, '')}/admin`, {
          auth: { token: data.token },
          transports: ['websocket'],
          reconnection: true,
        })
        activeSocket = s
        setSocket(s)
        // Expose for E2E tests to simulate server events (never in production).
        if (process.env.NODE_ENV !== 'production') {
          ;(window as unknown as { __adminSocket?: Socket }).__adminSocket = s
        }

        s.on('connect', () => {
          setConnected(true)
          s.emit('subscribe', { room: 'dashboard' })
          s.emit('subscribe', { room: 'impersonations' })
        })
        s.on('disconnect', () => setConnected(false))
        s.on('connect_error', (err: Error & { data?: { code?: string } }) => {
          if (err?.data?.code === 'TOKEN_EXPIRED') {
            s.disconnect()
            if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
            reconnectTimer.current = setTimeout(() => void connect(), 500)
          }
        })

        s.on('anomaly.detected', (event: AnomalyDetectedEvent) => {
          setLiveAnomalies((prev) => [event, ...prev].slice(0, MAX_LIVE_ANOMALIES))
          void queryClient.invalidateQueries({ queryKey: qk.admin.dashboard.anomalies() })
          if (event.severity === 'critical' || event.severity === 'high') {
            toast.warning(`Anomaly: ${event.kind}`)
          }
        })

        const onImpersonationChange = (
          _event: ImpersonationStartedEvent | ImpersonationEndedEvent,
        ) => {
          void queryClient.invalidateQueries({ queryKey: qk.admin.impersonation.active() })
        }
        s.on('impersonation.started', onImpersonationChange)
        s.on('impersonation.ended', onImpersonationChange)

        s.on('export.progress', (_event: ExportProgressEvent) => {
          // Per-export UIs subscribe to their own `exports:<jobId>` room and
          // handle progress locally; nothing global to do here.
        })

        s.on('flag.changed', () => {
          void queryClient.invalidateQueries({ queryKey: ['admin', 'flags'] })
        })
      } catch {
        // No socket → dashboards fall back to TanStack polling intervals.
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

  const value = useMemo<AdminSocketValue>(
    () => ({ socket, connected, liveAnomalies }),
    [socket, connected, liveAnomalies],
  )

  return createElement(AdminSocketContext.Provider, { value }, children)
}

export function useAdminSocket(): AdminSocketValue {
  return useContext(AdminSocketContext)
}

/**
 * Subscribe to a specific export's progress room for the lifetime of the caller.
 * Returns the latest progress (0..100) or null before the first event.
 */
export function useExportProgress(jobId: string | null): number | null {
  const { socket } = useAdminSocket()
  const [progress, setProgress] = useState<number | null>(null)

  const handler = useCallback(
    (event: ExportProgressEvent) => {
      if (event.jobId === jobId) setProgress(event.progress)
    },
    [jobId],
  )

  useEffect(() => {
    if (!socket || !jobId) return
    const room = `exports:${jobId}`
    socket.emit('subscribe', { room })
    socket.on('export.progress', handler)
    return () => {
      socket.emit('unsubscribe', { room })
      socket.off('export.progress', handler)
    }
  }, [socket, jobId, handler])

  return progress
}
