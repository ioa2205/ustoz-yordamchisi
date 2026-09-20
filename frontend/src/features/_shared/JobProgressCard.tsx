'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { CircleCheck, Loader2, RotateCcw, TriangleAlert } from 'lucide-react'
import type { JobStatus } from '@app/types'
import { Button, Progress, cx } from '@/components/ua'

interface JobProgressCardProps {
  job: JobStatus | null
  /** Text as it streams in (token by token, from socket events). */
  previewText?: string | null
  /** Before anything starts: what this will make. */
  idle?: ReactNode
  /** Short line shown when no job has started and no `idle` content is given. */
  idleTitle?: string
  /** Overrides the running label ("Tayyorlanmoqda…" / "Yozilmoqda…"). */
  activeTitle?: string
  doneTitle?: string
  /** A second line under the done title ("Opening the editor…"). */
  doneBody?: string
  failedTitle?: string
  onRetry?: () => void
  className?: string
  /** Render as a plain block (inside a card or panel) instead of its own card. */
  bare?: boolean
}

/**
 * Where a generation job shows its progress: what will be made, then a calm
 * progress line with the text as it arrives, then done or a plain failure
 * with a retry. No shimmer, no glow; the region is announced politely.
 */
export function JobProgressCard({
  job,
  previewText,
  idle,
  idleTitle,
  activeTitle,
  doneTitle,
  doneBody,
  failedTitle,
  onRetry,
  className,
  bare,
}: JobProgressCardProps) {
  const tc = useTranslations('content.common')
  const streamRef = useRef<HTMLDivElement>(null)

  // Keep the newest line in view as the draft grows.
  useEffect(() => {
    const el = streamRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [previewText])

  const wrap = (children: ReactNode, busy?: boolean) => (
    <div className={cx(bare ? 'ua-gen' : 'ua-card ua-gen', className)} aria-busy={busy || undefined}>
      {children}
    </div>
  )

  if (!job) {
    return wrap(idle ?? <p className="ua-hint">{idleTitle ?? tc('loading')}</p>)
  }

  const isRunning = job.status === 'queued' || job.status === 'active'
  const isStreaming = isRunning && Boolean(previewText)
  const label = isRunning
    ? activeTitle ?? (isStreaming ? tc('streaming') : tc('thinking'))
    : job.status === 'completed'
      ? doneTitle ?? tc('saved')
      : failedTitle ?? tc('saveFailed')

  return wrap(
    <>
      <p className="ua-gen-status" data-state={isRunning ? 'running' : job.status} role="status" aria-live="polite">
        {isRunning ? (
          <Loader2 size={18} className="ua-spin" aria-hidden="true" />
        ) : job.status === 'completed' ? (
          <CircleCheck size={18} aria-hidden="true" />
        ) : (
          <TriangleAlert size={18} aria-hidden="true" />
        )}
        {label}
      </p>

      {isRunning || job.status === 'completed' ? (
        <Progress value={job.progress ?? (job.status === 'completed' ? 100 : 8)} label={label} />
      ) : null}

      {isRunning && !previewText ? (
        <div className="ua-gen-lines" aria-hidden="true">
          <span className="ua-skel" style={{ width: '78%' }} />
          <span className="ua-skel" style={{ width: '92%' }} />
          <span className="ua-skel" style={{ width: '64%' }} />
        </div>
      ) : null}

      {previewText ? (
        <div ref={streamRef} className="ua-gen-stream" aria-live="polite" aria-busy={isRunning}>
          {previewText}
        </div>
      ) : null}

      {isRunning ? <p className="ua-hint">{tc('generationHint')}</p> : null}
      {job.status === 'completed' && doneBody ? <p className="ua-hint">{doneBody}</p> : null}

      {job.status === 'failed' ? (
        <>
          {job.error?.message ? <p className="ua-error">{job.error.message}</p> : null}
          {onRetry ? (
            <div>
              <Button size="sm" icon={<RotateCcw size={16} aria-hidden="true" />} onClick={onRetry}>
                {tc('tryAgain')}
              </Button>
            </div>
          ) : null}
        </>
      ) : null}
    </>,
    isRunning,
  )
}
