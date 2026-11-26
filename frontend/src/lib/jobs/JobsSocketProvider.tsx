'use client'

import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react'
import type { Socket } from 'socket.io-client'
import { useQueryClient } from '@tanstack/react-query'
import type { JobStatus } from '@app/types'
import { qk } from '../query/keys'
import { useNamespaceSocket } from '../realtime/useNamespaceSocket'

interface GatewayJobEvent {
  jobId?: string
  progress?: unknown
  result?: unknown
  error?: unknown
}

function parseProgress(raw: unknown, fallback: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (raw && typeof raw === 'object' && 'progress' in raw) {
    const nested = (raw as { progress?: unknown }).progress
    if (typeof nested === 'number' && Number.isFinite(nested)) return nested
  }
  return fallback
}

function parseResult(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

function parseError(raw: unknown): { code: string; message: string } {
  if (raw && typeof raw === 'object' && 'message' in raw) {
    const obj = raw as { code?: unknown; message?: unknown }
    return {
      code: typeof obj.code === 'string' && obj.code ? obj.code : 'JOB_FAILED',
      message: typeof obj.message === 'string' && obj.message ? obj.message : 'Job failed',
    }
  }
  return {
    code: 'JOB_FAILED',
    message: typeof raw === 'string' && raw ? raw : 'Job failed',
  }
}

interface JobsSocketContextValue {
  socket: Socket | null
  connected: boolean
}

const JobsSocketContext = createContext<JobsSocketContextValue>({
  socket: null,
  connected: false,
})

/**
 * Establishes the `/jobs` socket at app-shell mount via the shared
 * {@link useNamespaceSocket} lifecycle (scoped-token handshake, TOKEN_EXPIRED
 * re-mint, teardown). `progress` / `completed` / `failed` (and legacy
 * `job:update`) events are written straight into the TanStack cache; when the
 * socket is down, `useJob` polls as a fallback.
 */
export function JobsSocketProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  // Updates are only missed while the socket is down (offline, idle backend,
  // hidden tab). Refetch on every connect after the first; on the first one the
  // queries are already fresh, and a refetch there can land after a newer
  // socket event and overwrite it with stale data.
  const connectedBefore = useRef(false)

  const { socket, connected } = useNamespaceSocket({
    namespace: 'jobs',
    defer: true,
    onConnect: () => {
      if (connectedBefore.current) void queryClient.invalidateQueries({ queryKey: ['jobs'] })
      connectedBefore.current = true
    },
    registerHandlers: (s) => {
      s.on('job:update', (job: JobStatus) => {
        queryClient.setQueryData(qk.jobs.detail(job.id), job)
      })
      s.on('progress', (payload: GatewayJobEvent) => {
        const jobId = payload?.jobId
        if (!jobId) return
        queryClient.setQueryData<JobStatus>(qk.jobs.detail(jobId), (prev) => {
          if (prev?.status === 'completed' || prev?.status === 'failed') return prev
          return {
            id: jobId,
            status: 'active',
            progress: parseProgress(payload.progress, prev?.progress ?? 0),
            ...(prev?.result !== undefined ? { result: prev.result } : {}),
          }
        })
      })
      s.on('completed', (payload: GatewayJobEvent) => {
        const jobId = payload?.jobId
        if (!jobId) return
        void queryClient.cancelQueries({ queryKey: qk.jobs.detail(jobId) })
        queryClient.setQueryData<JobStatus>(qk.jobs.detail(jobId), {
          id: jobId,
          status: 'completed',
          progress: 100,
          result: parseResult(payload.result),
        })
      })
      s.on('failed', (payload: GatewayJobEvent) => {
        const jobId = payload?.jobId
        if (!jobId) return
        void queryClient.cancelQueries({ queryKey: qk.jobs.detail(jobId) })
        queryClient.setQueryData<JobStatus>(qk.jobs.detail(jobId), {
          id: jobId,
          status: 'failed',
          progress: 0,
          error: parseError(payload.error),
        })
      })
    },
  })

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
