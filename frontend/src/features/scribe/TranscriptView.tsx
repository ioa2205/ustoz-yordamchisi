'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Bookmark } from 'lucide-react'
import { cx } from '@/components/ua/cx'
import { useScribeStore } from './scribe-store'

function formatMs(ms: number): string {
  const total = Math.floor(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

/**
 * The live notes: each piece of speech as it arrives, its time on the left.
 * Follows the newest line while the teacher is at the bottom; clicking a line
 * marks that moment. Announced politely; unfinished lines read softer.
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
      className={cx('ua-transcript', className)}
      aria-live="polite"
      aria-label={t('transcript.ariaLabel')}
    >
      {transcript.length === 0 ? (
        <p className="ua-transcript-empty">{emptyLabel ?? t('transcript.empty')}</p>
      ) : (
        <ul>
          {transcript.map((entry) => (
            <li key={entry.sequence}>
              <button
                type="button"
                className="ua-transcript-line"
                data-interim={entry.isFinal ? undefined : ''}
                disabled={!onBookmarkAt}
                onClick={() => onBookmarkAt?.(entry.startMs / 1000)}
                title={onBookmarkAt ? t('transcript.bookmarkMoment') : undefined}
              >
                <span className="ua-transcript-time">{formatMs(entry.startMs)}</span>
                <span className="ua-transcript-text">
                  {entry.speakerLabel && entry.speakerLabel !== 'unknown' ? <b>{entry.speakerLabel}:</b> : null}
                  <span>{entry.text}</span>
                </span>
                {onBookmarkAt ? <Bookmark size={15} className="ua-transcript-mark" aria-hidden="true" /> : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
