'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import type { JobStatus } from '@app/types'
import { toast } from '@app/ui'

export type ExportFormat = 'pdf' | 'docx' | 'pptx'

export interface ExportJob {
  isPending: boolean
  job: JobStatus | null | undefined
  reset: () => void
}

/**
 * Follows an export job. When the file is ready the teacher gets a toast with
 * a "Download" button: a click there opens the file (a popup opened from a
 * finished background job would be blocked).
 */
export function useExportDownload(job: ExportJob) {
  const tc = useTranslations('content.common')
  const e = useTranslations('content.common.editor')
  const handled = useRef<string | null>(null)

  useEffect(() => {
    const status = job.job?.status
    if (!job.job || handled.current === `${job.job.id}:${status}`) return
    if (status === 'completed') {
      handled.current = `${job.job.id}:${status}`
      const url = (job.job.result as { url?: string } | undefined)?.url
      if (url) {
        toast.success(tc('exportReady'), {
          duration: 20_000,
          action: { label: e('download'), onClick: () => window.open(url, '_blank', 'noopener') },
        })
      } else {
        toast.success(tc('exportReady'))
      }
      job.reset()
    } else if (status === 'failed') {
      handled.current = `${job.job.id}:${status}`
      toast.error(tc('exportFailed'))
      job.reset()
    }
  }, [job, tc, e])

  return job.isPending || job.job?.status === 'queued' || job.job?.status === 'active'
}
