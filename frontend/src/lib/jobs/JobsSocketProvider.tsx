'use client'

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSession } from 'next-auth/react'
import { io, type Socket } from 'socket.io-client'
import { useQueryClient } from '@tanstack/react-query'
import type { JobStatus } from '@app/types'
import { env } from '../env'
import { qk } from '../query/keys'
import { api, call } from '../api/client'

interface JobsSocketContextValue {
  socket: Socket | null
  connected: boolean
}

const JobsSocketContext = createContext<JobsSocketContextValue>({
  socket: null,
  connected: false,
})

/**
 * Establishes the `/jobs` socket connection at app-shell mount. We mint a
 * short-lived socket token via the backend (`/auth/socket-token`) instead
 * of reusing the access bearer — the websocket carries the token in its
 * handshake auth payload, so a leak via reverse proxy access logs leaks a
 * scoped credential rather than the long-lived bearer.
 *
 * On `connect_error` with code `TOKEN_EXPIRED` we re-mint and reconnect.
 * Other errors bubble up to TanStack's polling fallback in useJob.
 */
export function JobsSocketProvider({ children }: { children: ReactNode }) {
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

        const s = io(`${env.apiBaseUrl().replace(/\/api\/v1$/, '')}/jobs`, {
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
        s.on('job:update', (job: JobStatus) => {
          queryClient.setQueryData(qk.jobs.detail(job.id), job)
        })
      } catch {
        // Polling fallback in useJob handles this.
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

  const value = useMemo<JobsSocketContextValue>(
    () => ({ socket, connected }),
    [socket, connected],
  )

  return (
    <JobsSocketContext.Provider value={value}>{children}</JobsSocketContext.Provider>
  )
}

export function useJobsSocket(): JobsSocketContextValue {
  return useContext(JobsSocketContext)
}
