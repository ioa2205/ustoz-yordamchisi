'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Bookmark, Loader2, Mic, Pause, Play, ShieldCheck, Square, TriangleAlert } from 'lucide-react'
import type { ScribeConnection } from '@/features/scribe/types'
import { LevelMeter } from '@/features/scribe/widget-parts'
import { Elapsed } from './Elapsed'

export type RecorderVariant = 'ready' | 'recording' | 'paused' | 'processing' | 'error'

/** Whether the audio reaches the server: a dot and a word, always legible. */
function Connection({ connection }: { connection: ScribeConnection }) {
  const t = useTranslations('scribe')
  return (
    <span className="yd-live-conn" data-state={connection} role="status" aria-live="polite">
      <i aria-hidden="true" />
      {t(`connection.${connection}`)}
    </span>
  )
}

/** The navy night panel: timer, level, pause / end / mark, or the state around them. */
export function RecorderPanel({
  variant,
  level,
  connection,
  startedAt,
  now,
  bookmarkCount,
  errorMessage,
  recapHref,
  onStart,
  onBookmark,
  onTogglePause,
  onEnd,
  onRetry,
  onCancel,
  onReset,
}: {
  variant: RecorderVariant
  level: number
  connection: ScribeConnection
  startedAt: number | null
  now?: number | undefined
  bookmarkCount: number
  errorMessage: string | null
  recapHref?: string | null | undefined
  onStart: () => void
  onBookmark: () => void
  onTogglePause: () => void
  onEnd: () => void
  onRetry: () => void
  onCancel: () => void
  onReset?: (() => void) | undefined
}) {
  const t = useTranslations('app.live')
  const tScribe = useTranslations('scribe')

  if (variant === 'processing') {
    return (
      <section className="yd-live-panel" aria-label={t('panel.label')} role="status" aria-live="polite">
        <Loader2 size={28} strokeWidth={1.75} className="yd-spin yd-live-panel-icon" aria-hidden="true" />
        <h2 className="yd-live-panel-title">{t('status.processingTitle')}</h2>
        <p className="yd-live-panel-text">{t('status.processingBody')}</p>
        {recapHref || onReset ? (
          <div className="yd-live-actions">
            {recapHref ? (
              <Link href={recapHref} className="yd-live-btn" data-tone="start">
                {t('dock.open')}
              </Link>
            ) : null}
            {onReset ? (
              <button type="button" className="yd-live-btn" onClick={onReset}>
                {t('error.cancel')}
              </button>
            ) : null}
          </div>
        ) : null}
      </section>
    )
  }

  if (variant === 'error') {
    return (
      <section className="yd-live-panel" aria-label={t('panel.label')} role="alert">
        <TriangleAlert size={28} strokeWidth={1.75} className="yd-live-panel-icon" aria-hidden="true" />
        <h2 className="yd-live-panel-title">{t('error.title')}</h2>
        <p className="yd-live-panel-text">{errorMessage ?? t('error.fallback')}</p>
        <div className="yd-live-actions">
          <button type="button" className="yd-live-btn" data-tone="start" onClick={onRetry}>
            {t('error.retry')}
          </button>
          <a
            className="yd-live-btn"
            href={tScribe('micError.docsUrl')}
            target="_blank"
            rel="noreferrer"
          >
            {t('error.help')}
          </a>
          <button type="button" className="yd-live-btn" onClick={onCancel}>
            {t('error.cancel')}
          </button>
        </div>
      </section>
    )
  }

  if (variant === 'ready') {
    return (
      <section className="yd-live-panel" data-ready="" aria-labelledby="yd-live-ready">
        <button
          type="button"
          className="yd-live-start"
          onClick={onStart}
          aria-label={t('ready.start')}
        >
          <Mic size={36} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <h2 id="yd-live-ready" className="yd-live-panel-title">
          {t('ready.title')}
        </h2>
        <p className="yd-live-panel-text">{t('ready.body')}</p>
        <p className="yd-live-note">
          <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
          {t('ready.hint')}
        </p>
      </section>
    )
  }

  const paused = variant === 'paused'
  return (
    <section className="yd-live-panel" aria-label={t('panel.label')}>
      <div className="yd-live-status" data-paused={paused ? '' : undefined}>
        <span className="yd-live-dot" aria-hidden="true" />
        <span>{paused ? t('panel.paused') : t('panel.recording')}</span>
        <Connection connection={connection} />
      </div>
      <Elapsed startedAt={startedAt} now={now} />
      <LevelMeter level={level} className="yd-live-level" />
      <div className="yd-live-actions">
        <button type="button" className="yd-live-btn" onClick={onBookmark}>
          <Bookmark size={18} strokeWidth={1.75} aria-hidden="true" />
          {t('panel.mark')}
        </button>
        <button type="button" className="yd-live-btn" onClick={onTogglePause}>
          {paused ? (
            <Play size={18} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Pause size={18} strokeWidth={1.75} aria-hidden="true" />
          )}
          {paused ? t('panel.resume') : t('panel.pause')}
        </button>
        <button type="button" className="yd-live-btn" data-tone="end" onClick={onEnd}>
          <Square size={16} strokeWidth={1.75} aria-hidden="true" />
          {t('panel.end')}
        </button>
      </div>
      <p className="yd-live-note" role="status">
        {t('panel.marks', { count: bookmarkCount })}
      </p>
      <p className="yd-live-note">{t('panel.audioNote')}</p>
    </section>
  )
}
