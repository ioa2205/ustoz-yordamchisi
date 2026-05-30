'use client'

import { useEffect, useRef } from 'react'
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
 * that chunk's start time.
 */
export function TranscriptView({
  onBookmarkAt,
  emptyLabel = 'Transcript will appear here as you speak.',
  className,
}: {
  onBookmarkAt?: (atSeconds: number) => void
  emptyLabel?: string
  className?: string
}) {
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
      className={cn('h-full overflow-y-auto rounded-md bg-muted/40 p-3 text-sm', className)}
      aria-live="polite"
      aria-label="Live transcript"
    >
      {transcript.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">{emptyLabel}</p>
      ) : (
        <ul className="space-y-1.5">
          {transcript.map((entry) => (
            <li key={entry.sequence}>
              <button
                type="button"
                disabled={!onBookmarkAt}
                onClick={() => onBookmarkAt?.(entry.startMs / 1000)}
                title={onBookmarkAt ? 'Bookmark this moment' : undefined}
                className={cn(
                  'group flex w-full items-start gap-2 rounded px-1.5 py-1 text-left',
                  onBookmarkAt && 'hover:bg-accent-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  !entry.isFinal && 'opacity-70',
                )}
              >
                <span className="mt-0.5 shrink-0 font-mono text-[10px] text-muted-foreground">
                  {formatMs(entry.startMs)}
                </span>
                <span className="min-w-0 flex-1">
                  {entry.speakerLabel && entry.speakerLabel !== 'unknown' ? (
                    <span className="mr-1 font-medium text-foreground">{entry.speakerLabel}:</span>
                  ) : null}
                  <span>{entry.text}</span>
                </span>
                {onBookmarkAt ? (
                  <Bookmark className="mt-0.5 size-3 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100" />
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
