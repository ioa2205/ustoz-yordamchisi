'use client'

import { useQuery } from '@tanstack/react-query'
import type { JobStatus } from '@app/types'
import { api, call } from '../api/client'
import { qk } from '../query/keys'
import { useJobsSocket } from './JobsSocketProvider'

/**
 * Subscribe to a background job. When the JobsSocketProvider is connected,
 * the cache is populated by socket events (see `job:update` listener) and
 * polling is disabled. When the socket is down (cold start, transient
 * network drop), TanStack polls `/jobs/:id` every 2 s until the job is
 * terminal — this keeps long-running AI generations observable even on
 * mobile networks where websockets stall.
 *
 * Returns `null` while the job is not yet enqueued (caller passed undefined).
 */
export function useJob(jobId: string | undefined): JobStatus | null {
  const { connected } = useJobsSocket()
  const enabled = Boolean(jobId)

  const query = useQuery({
    queryKey: jobId ? qk.jobs.detail(jobId) : ['jobs', 'detail', '__noop__'],
    enabled,
    queryFn: async (): Promise<JobStatus> => {
      return call(api.GET('/jobs/{id}', { params: { path: { id: jobId! } } }))
    },
    // Poll only when the socket is down OR when the job is still running.
    refetchInterval: (q) => {
      const status = q.state.data?.status
      if (status === 'completed' || status === 'failed') return false
      return connected ? false : 2000
    },
    meta: { silentError: true },
  })

  return query.data ?? null
}
