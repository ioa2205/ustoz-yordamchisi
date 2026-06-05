'use client'

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Socket } from 'socket.io-client'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@app/ui'
import { qk } from '@/lib/query/keys'
import { useNamespaceSocket } from '@/lib/realtime/useNamespaceSocket'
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
 * Single `/admin` namespace connection, established at admin-shell mount via the
 * shared {@link useNamespaceSocket} lifecycle (scoped-token handshake,
 * TOKEN_EXPIRED re-mint, teardown). On connect we join the `dashboard` and
 * `impersonations` rooms; per-export progress rooms are joined on demand by
 * {@link useExportProgress}. The handshake requires `audit:read`; without it the
 * connection silently no-ops and dashboards fall back to TanStack polling.
 */
export function AdminSocketProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [liveAnomalies, setLiveAnomalies] = useState<AnomalyDetectedEvent[]>([])

  const { socket, connected } = useNamespaceSocket({
    namespace: 'admin',
    registerHandlers: (s) => {
      // Expose for E2E tests to simulate server events (never in production).
      if (process.env.NODE_ENV !== 'production') {
        ;(window as unknown as { __adminSocket?: Socket }).__adminSocket = s
      }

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
        // Per-export UIs subscribe to their own `exports:<jobId>` room and handle
        // progress locally (see useExportProgress); nothing global to do here.
      })

      s.on('flag.changed', () => {
        void queryClient.invalidateQueries({ queryKey: ['admin', 'flags'] })
      })
    },
    onConnect: (s) => {
      s.emit('subscribe', { room: 'dashboard' })
      s.emit('subscribe', { room: 'impersonations' })
    },
  })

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
