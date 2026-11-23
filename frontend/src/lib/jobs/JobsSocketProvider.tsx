'use client'

import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { Socket } from 'socket.io-client'
import { useQueryClient } from '@tanstack/react-query'
import type { JobStatus } from '@app/types'
import { qk } from '../query/keys'
import { useNamespaceSocket } from '../realtime/useNamespaceSocket'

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
 * re-mint, teardown). `job:update` events are written straight into the
 * TanStack cache; when the socket is down, `useJob` polls as a fallback.
 */
export function JobsSocketProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()

  const { socket, connected } = useNamespaceSocket({
    namespace: 'jobs',
    onConnect: () => { void queryClient.invalidateQueries({ queryKey: ['jobs'] }) },
    registerHandlers: (s) => {
      s.on('job:update', (job: JobStatus) => {
        queryClient.setQueryData(qk.jobs.detail(job.id), job)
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
