'use client'

import { useTranslations } from 'next-intl'
import { Loader2, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react'
import type { JobStatus } from '@app/types'
import {
  Card,
  CardContent,
  CardHeader,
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

/**
 * The shared generation canvas behind every AI surface. While a job runs it
 * reads like a manuscript being drafted in real time — a mono status eyebrow, a
 * quiet accent bloom, and the streaming text rendered in the display serif with
 * a blinking caret. Resolves to a calm success or a clear failure.
 */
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
      <Card className="border-dashed">
        <CardHeader className="py-5">
          <p className="font-mono text-[0.7rem] uppercase tracking-[0.24em] text-muted-foreground">
            {idleTitle ?? tc('loading')}
          </p>
        </CardHeader>
      </Card>
    )
  }

  const isRunning = job.status === 'queued' || job.status === 'active'

  const statusLabel = isRunning
    ? activeTitle ?? tl('generating')
    : job.status === 'completed'
      ? doneTitle ?? tc('saved')
      : failedTitle ?? tc('saveFailed')

  const Icon =
    job.status === 'completed'
      ? CheckCircle2
      : job.status === 'failed'
        ? AlertCircle
        : isRunning && previewText
          ? Sparkles
          : Loader2

  return (
    <Card className="relative overflow-hidden">
      {isRunning ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-pulse bg-[radial-gradient(70%_100%_at_50%_0%,hsl(var(--accent)/0.08),transparent_65%)]"
        />
      ) : null}
      <CardHeader className="relative pb-3">
        <p
          className={cn(
            'flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.24em]',
            job.status === 'completed' && 'text-success',
            job.status === 'failed' && 'text-destructive',
            isRunning && 'text-accent-700 dark:text-accent-200',
          )}
        >
          <Icon
            className={cn(
              'size-3.5',
              isRunning && !previewText && 'animate-spin',
              isRunning && previewText && 'animate-pulse',
            )}
          />
          {statusLabel}
        </p>
      </CardHeader>
      <CardContent className="relative space-y-4">
        <Progress
          value={job.progress ?? (job.status === 'completed' ? 100 : 0)}
          aria-label={statusLabel}
        />
        {previewText ? (
          <div
            className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-background/60 p-4 font-display text-sm leading-relaxed text-foreground/90"
            aria-live="polite"
            aria-busy={isRunning}
          >
            {previewText}
            {isRunning ? (
              <span className="ml-0.5 inline-block h-4 w-[2px] -translate-y-px animate-pulse bg-accent align-middle" />
            ) : null}
          </div>
        ) : null}
        {job.status === 'failed' && job.error ? (
          <p className="text-sm text-destructive">{job.error.message}</p>
        ) : null}
      </CardContent>
    </Card>
  )
}
