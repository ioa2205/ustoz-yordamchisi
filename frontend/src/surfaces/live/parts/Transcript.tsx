'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowDown, Bookmark } from 'lucide-react'
import type { TranscriptEntry } from '@/features/scribe/types'
import { formatMark } from '../live-model'

/**
 * The live notes. `role="log"` with `aria-live="off"`: it streams quickly, so
 * it is read on request. It follows the newest line unless the teacher has
 * scrolled up; a line marks its moment.
 */
export function Transcript({
  entries,
  onMark,
}: {
  entries: readonly TranscriptEntry[]
  onMark: (atSeconds: number) => void
}) {
  const t = useTranslations('app.live')
  const logRef = useRef<HTMLDivElement>(null)
  const [pinned, setPinned] = useState(true)

  useEffect(() => {
    const el = logRef.current
    if (el && pinned) el.scrollTop = el.scrollHeight
  }, [entries, pinned])

  function onScroll() {
    const el = logRef.current
    if (!el) return
    setPinned(el.scrollHeight - el.scrollTop - el.clientHeight < 48)
  }

  function jump() {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
    setPinned(true)
  }

  return (
    <section className="yd-live-card yd-live-notes" aria-labelledby="yd-live-notes">
      <h2 id="yd-live-notes" className="yd-live-card-title">
        {t('log.title')}
      </h2>
      <div
        ref={logRef}
        className="yd-live-log"
        role="log"
        aria-live="off"
        aria-label={t('log.label')}
        tabIndex={0}
        onScroll={onScroll}
      >
        {entries.length === 0 ? (
          <p className="yd-live-empty">{t('log.empty')}</p>
        ) : (
          <ol>
            {entries.map((entry) => (
              <li key={entry.sequence}>
                <button
                  type="button"
                  className="yd-live-line"
                  data-interim={entry.isFinal ? undefined : ''}
                  onClick={() => onMark(entry.startMs / 1000)}
                  title={t('log.mark')}
                >
                  <span className="yd-live-line-time">{formatMark(entry.startMs)}</span>
                  <span className="yd-live-line-text">
                    {entry.speakerLabel && entry.speakerLabel !== 'unknown' ? (
                      <b>{entry.speakerLabel}: </b>
                    ) : null}
                    {entry.text}
                  </span>
                  <Bookmark size={15} strokeWidth={1.75} className="yd-live-line-mark" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
      {!pinned && entries.length > 0 ? (
        <button type="button" className="yd-live-jump" onClick={jump}>
          <ArrowDown size={15} strokeWidth={1.75} aria-hidden="true" />
          {t('log.jump')}
        </button>
      ) : null}
    </section>
  )
}
