'use client'

import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../api/client'
import { useExportProgress } from '../realtime/use-admin-socket'
import type { AdminJobState } from '../api/types'

export interface ExportJobState {
  progress: number
  status: AdminJobState
  signedUrl: string | null
  error: string | null
}

/**
 * Tracks a background export job. Progress comes from the `/admin` socket
 * (`export.progress`) when available, with a 2s status poll as fallback that
 * stops once the job completes or fails. The signed URL is surfaced (never
 * auto-downloaded) so the operator clicks to fetch.
 */
export function useExportJob(jobId: string | null, kind: 'audit' | 'export'): ExportJobState {
  const socketProgress = useExportProgress(jobId)
  const status = useQuery({
    queryKey: ['admin', 'export-job', kind, jobId],
    enabled: Boolean(jobId),
    queryFn: () =>
      kind === 'audit'
        ? adminApi.audit.exportStatus(jobId!)
        : adminApi.exports.status(jobId!),
    refetchInterval: (query) => {
      const s = query.state.data?.status
      return s === 'completed' || s === 'failed' ? false : 2000
    },
    meta: { silentError: true },
  })

  return {
    progress: socketProgress ?? status.data?.progress ?? 0,
    status: status.data?.status ?? 'pending',
    signedUrl: status.data?.signedUrl ?? null,
    error: status.data?.error ?? null,
  }
}
