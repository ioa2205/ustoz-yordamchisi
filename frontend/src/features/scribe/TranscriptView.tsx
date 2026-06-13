'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Bookmark } from 'lucide-react'
import { cn } from '@app/ui'
import { useScribeStore } from './scribe-store'

function formatMs(ms: number): string {
  const total = Math.floor(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

/**
 * Appends transcript deltas as they stream in, auto-scrolls when the teacher is
 * already at the bottom, and lets them click any chunk to drop a bookmark at
 * that chunk's start time. `aria-live="polite"` so screen readers hear new text
 * without interrupting; interim (non-final) chunks read at reduced emphasis.
 */
export function TranscriptView({
  onBookmarkAt,
  emptyLabel,
  className,
}: {
  onBookmarkAt?: (atSeconds: number) => void
  emptyLabel?: string
  className?: string
}) {
  const t = useTranslations('scribe')
  const transcript = useScribeStore((s) => s.transcript)
  const containerRef = useRef<HTMLDivElement>(null)
  const pinnedRef = useRef(true)

  const onScroll = () => {
    const el = containerRef.current
    if (!el) return
    pinnedRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
  }

  useEffect(() => {
    const el = containerRef.current
    if (el && pinnedRef.current) el.scrollTop = el.scrollHeight
  }, [transcript])

  return (
    <div
      ref={containerRef}
      onScroll={onScroll}
      className={cn(
        'h-full overflow-y-auto rounded-lg border border-border bg-secondary/40 p-3 text-sm leading-relaxed',
        className,
      )}
      aria-live="polite"
      aria-label={t('transcript.ariaLabel')}
    >
      {transcript.length === 0 ? (
        <p className="flex h-full min-h-16 items-center justify-center px-4 text-center text-xs text-muted-foreground">
          {emptyLabel ?? t('transcript.empty')}
        </p>
      ) : (
        <ul className="space-y-1">
          {transcript.map((entry) => (
            <li key={entry.sequence}>
              <button
                type="button"
                disabled={!onBookmarkAt}
                onClick={() => onBookmarkAt?.(entry.startMs / 1000)}
                title={onBookmarkAt ? t('transcript.bookmarkMoment') : undefined}
                className={cn(
                  'group flex w-full items-start gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors',
                  onBookmarkAt &&
                    'hover:bg-accent-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-accent-900/30',
                  !entry.isFinal && 'opacity-65',
                )}
              >
                <span className="mt-0.5 shrink-0 font-mono text-[0.65rem] tabular-nums text-muted-foreground">
                  {formatMs(entry.startMs)}
                </span>
                <span className="min-w-0 flex-1">
                  {entry.speakerLabel && entry.speakerLabel !== 'unknown' ? (
                    <span className="mr-1 font-semibold text-foreground">{entry.speakerLabel}:</span>
                  ) : null}
                  <span className="text-foreground/90">{entry.text}</span>
                  {!entry.isFinal ? (
                    <span
                      aria-hidden
                      className="ml-1.5 inline-block size-1.5 translate-y-[-1px] animate-pulse rounded-full bg-primary/70 align-middle motion-reduce:animate-none"
                    />
                  ) : null}
                </span>
                {onBookmarkAt ? (
                  <Bookmark className="mt-0.5 size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
