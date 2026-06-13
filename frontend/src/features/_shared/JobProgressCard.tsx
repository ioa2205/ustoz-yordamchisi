'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, CheckCircle2, AlertCircle, Sparkles, RotateCcw } from 'lucide-react'
import type { JobStatus } from '@app/types'
import {
  AppButton,
  Card,
  CardContent,
  CardHeader,
  Progress,
  cn,
} from '@app/ui'
import { Reveal } from '@/lib/motion'

interface JobProgressCardProps {
  job: JobStatus | null
  /** Optional streaming preview body (token-by-token text from socket events). */
  previewText?: string | null
  /** Empty-state title shown when no job started yet. */
  idleTitle?: string
  /** Active-state title (overrides the thinking/streaming auto-labels). */
  activeTitle?: string
  /** Completed-state title. */
  doneTitle?: string
  /** Failed-state title. */
  failedTitle?: string
  /** Render a coral "Try again" affordance on failure. */
  onRetry?: () => void
  className?: string
}

/**
 * The shared generation canvas behind every AI surface (plan.md §4, Phase 4).
 * Coral is the AI accent here by design. The canvas resolves three moods:
 *
 *   • "thinking"  — queued/active with no tokens yet: a calm coral sheen sweeps
 *     the top edge, a pulsing spark names the state, and three shimmering lines
 *     stand in for the manuscript forming. Reassuring, never frantic.
 *   • "streaming" — tokens arriving: the text renders in the display serif with
 *     a blinking coral caret and auto-scrolls; the region is `aria-live` so a
 *     screen reader hears the draft as it lands.
 *   • resolved    — a quiet success check, or a clear failure with an optional
 *     coral "Try again".
 *
 * Every animation is CSS-token driven (`.ai-shimmer`, `.skeleton`) or guarded
 * with `motion-reduce:` so reduced-motion users get a calm, static canvas.
 */
export function JobProgressCard({
  job,
  previewText,
  idleTitle,
  activeTitle,
  doneTitle,
  failedTitle,
  onRetry,
  className,
}: JobProgressCardProps) {
  const tc = useTranslations('content.common')
  const streamRef = useRef<HTMLDivElement>(null)

  // Keep the latest token in view as the draft grows.
  useEffect(() => {
    const el = streamRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [previewText])

  if (!job) {
    return (
      <Card className={cn('border-dashed', className)}>
        <CardHeader className="flex flex-row items-center gap-2.5 py-5">
          <Sparkles className="size-4 text-ai" aria-hidden="true" />
          <p className="font-mono text-[0.7rem] uppercase tracking-[0.24em] text-muted-foreground">
            {idleTitle ?? tc('loading')}
          </p>
        </CardHeader>
      </Card>
    )
  }

  const isRunning = job.status === 'queued' || job.status === 'active'
  const isStreaming = isRunning && Boolean(previewText)
  const isThinking = isRunning && !previewText

  const statusLabel = isRunning
    ? activeTitle ?? (isStreaming ? tc('streaming') : tc('thinking'))
    : job.status === 'completed'
      ? doneTitle ?? tc('saved')
      : failedTitle ?? tc('saveFailed')

  const Icon =
    job.status === 'completed'
      ? CheckCircle2
      : job.status === 'failed'
        ? AlertCircle
        : Sparkles

  return (
    <Reveal>
      <Card
        className={cn('relative overflow-hidden', isRunning && 'border-ai/35', className)}
        aria-busy={isRunning}
      >
        {/* Coral sheen along the top edge while the model works. */}
        {isRunning ? (
          <div
            aria-hidden="true"
            className="ai-shimmer pointer-events-none absolute inset-x-0 top-0 h-0.5"
          />
        ) : null}
        {/* Soft coral bloom behind the header. */}
        {isRunning ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_100%_at_50%_0%,hsl(var(--ai)/0.07),transparent_60%)]"
          />
        ) : null}

        <CardHeader className="relative pb-3">
          <p
            className={cn(
              'flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.24em]',
              job.status === 'completed' && 'text-success',
              job.status === 'failed' && 'text-destructive',
              isRunning && 'text-ai-strong dark:text-ai',
            )}
            role="status"
            aria-live="polite"
          >
            <Icon
              className={cn(
                'size-3.5',
                isThinking && 'animate-spin motion-reduce:animate-none',
                isStreaming && 'animate-pulse motion-reduce:animate-none',
              )}
              aria-hidden="true"
            />
            {statusLabel}
          </p>
        </CardHeader>

        <CardContent className="relative space-y-4">
          <Progress
            value={job.progress ?? (job.status === 'completed' ? 100 : isRunning ? 8 : 0)}
            aria-label={statusLabel}
          />

          {isThinking ? (
            <div className="space-y-2.5" aria-hidden="true">
              <div className="skeleton h-3.5 w-[78%] rounded" />
              <div className="skeleton h-3.5 w-[92%] rounded" />
              <div className="skeleton h-3.5 w-[64%] rounded" />
            </div>
          ) : null}

          {previewText ? (
            <div
              ref={streamRef}
              className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-background/60 p-4 font-display text-sm leading-relaxed text-foreground/90"
              aria-live="polite"
              aria-busy={isRunning}
            >
              {previewText}
              {isRunning ? (
                <span className="ml-0.5 inline-block h-4 w-[2px] -translate-y-px animate-pulse bg-ai align-middle motion-reduce:animate-none" />
              ) : null}
            </div>
          ) : null}

          {isThinking ? (
            <p className="text-xs text-muted-foreground">{tc('generationHint')}</p>
          ) : null}

          {job.status === 'failed' ? (
            <div className="space-y-3">
              {job.error ? (
                <p className="text-sm text-destructive">{job.error.message}</p>
              ) : null}
              {onRetry ? (
                <AppButton variant="ai" size="sm" onClick={onRetry}>
                  <RotateCcw className="size-4" />
                  {tc('tryAgain')}
                </AppButton>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </Reveal>
  )
}
