'use client'

import { useTranslations } from 'next-intl'
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import type { JobStatus } from '@app/types'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Progress,
  cn,
} from '@app/ui'

interface JobProgressCardProps {
  job: JobStatus | null
  /** Optional streaming preview body (token-by-token text from socket events). */
  previewText?: string | null
  /** Empty-state title shown when no job started yet. */
  idleTitle?: string
  /** Active-state title. */
  activeTitle?: string
  /** Completed-state title. */
  doneTitle?: string
  /** Failed-state title. */
  failedTitle?: string
}

export function JobProgressCard({
  job,
  previewText,
  idleTitle,
  activeTitle,
  doneTitle,
  failedTitle,
}: JobProgressCardProps) {
  const tc = useTranslations('content.common')
  const tl = useTranslations('content.lessons')

  if (!job) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {idleTitle ?? tc('loading')}
          </CardTitle>
        </CardHeader>
      </Card>
    )
  }

  const statusLabel =
    job.status === 'queued'
      ? activeTitle ?? tl('generating')
      : job.status === 'active'
        ? activeTitle ?? tl('generating')
        : job.status === 'completed'
          ? doneTitle ?? tc('saved')
          : failedTitle ?? tc('saveFailed')

  const Icon =
    job.status === 'completed'
      ? CheckCircle2
      : job.status === 'failed'
        ? AlertCircle
        : Loader2

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Icon
            className={cn(
              'size-4',
              job.status === 'completed' && 'text-success',
              job.status === 'failed' && 'text-destructive',
              (job.status === 'active' || job.status === 'queued') &&
                'animate-spin text-accent-600',
            )}
          />
          {statusLabel}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Progress
          value={job.progress ?? (job.status === 'completed' ? 100 : 0)}
          aria-label={statusLabel}
        />
        {previewText ? (
          <div
            className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground"
            aria-live="polite"
            aria-busy={job.status === 'active' || job.status === 'queued'}
          >
            {previewText}
          </div>
        ) : null}
        {job.status === 'failed' && job.error ? (
          <p className="text-xs text-destructive">{job.error.message}</p>
        ) : null}
      </CardContent>
    </Card>
  )
}
