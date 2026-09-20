'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Bookmark, Pause, Play, Square } from 'lucide-react'
import { Button, cx } from '@/components/ua'
import { Markdown } from './Markdown'
import { useScribeStore } from './scribe-store'
import type { ScribeConnection, ScribePhase } from './types'

export function formatElapsed(ms: number): string {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return h > 0 ? `${h}:${mm}` : mm
}

/** Live mm:ss timer driven off the store's `startedAt`. */
export function SessionTimer({ className }: { className?: string }) {
  const startedAt = useScribeStore((s) => s.startedAt)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const elapsed = startedAt ? now - startedAt : 0
  return <span className={cx('ua-timer', className)}>{formatElapsed(elapsed)}</span>
}

const LEVEL_BARS = 40

/**
 * The microphone level as a row of bars filling from the left. Decorative
 * (the notes are the real signal), so it is hidden from assistive tech; only
 * colours change, which is motion-safe.
 */
export function LevelMeter({ level, className }: { level: number; className?: string }) {
  const lit = Math.min(LEVEL_BARS, Math.round(Math.min(1, level * 1.4) * LEVEL_BARS))
  return (
    <div className={cx('ua-level', className)} aria-hidden="true">
      {Array.from({ length: LEVEL_BARS }).map((_, i) => (
        <span key={i} data-on={i < lit ? '' : undefined} style={{ height: `${30 + ((i * 37) % 70)}%` }} />
      ))}
    </div>
  )
}

const CONNECTION_TONE: Record<ScribeConnection, { key: string; tone: 'ok' | 'warn' | 'danger' | undefined }> = {
  idle: { key: 'idle', tone: undefined },
  connecting: { key: 'connecting', tone: 'warn' },
  live: { key: 'live', tone: 'ok' },
  reconnecting: { key: 'reconnecting', tone: 'warn' },
  offline: { key: 'offline', tone: 'danger' },
}

/** Whether the recording reaches the server: a dot and a word, always legible. */
export function ConnectionBadge({ connection, className }: { connection: ScribeConnection; className?: string }) {
  const t = useTranslations('scribe')
  const meta = CONNECTION_TONE[connection]
  return (
    <span className={cx('ua-chip ua-conn', className)} data-tone={meta.tone} role="status" aria-live="polite">
      <i aria-hidden="true" data-pulse={connection === 'connecting' || connection === 'reconnecting' ? '' : undefined} />
      {t(`connection.${meta.key}`)}
    </span>
  )
}

export function RecordingControls({
  phase,
  busy,
  onBookmark,
  onTogglePause,
  onEnd,
  size = 'default',
  className,
}: {
  phase: ScribePhase
  busy?: boolean
  onBookmark: () => void
  onTogglePause: () => void
  onEnd: () => void
  size?: 'default' | 'sm'
  className?: string
}) {
  const t = useTranslations('scribe')
  const paused = phase === 'paused'
  const btnSize = size === 'sm' ? 'sm' : undefined
  return (
    <div className={cx('ua-rec-controls', className)}>
      <Button size={btnSize} icon={<Bookmark size={17} aria-hidden="true" />} onClick={onBookmark} disabled={busy}>
        {t('controls.bookmark')}
      </Button>
      <Button
        size={btnSize}
        icon={paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}
        onClick={onTogglePause}
        disabled={busy}
      >
        {paused ? t('controls.resume') : t('controls.pause')}
      </Button>
      <Button size={btnSize} tone="danger" icon={<Square size={16} aria-hidden="true" />} onClick={onEnd} disabled={busy}>
        {t('controls.end')}
      </Button>
    </div>
  )
}

/**
 * A summary's `content` of no fixed shape: strings as markdown, string lists
 * as bullets, objects section by section — whatever the summary schema is.
 */
export function SummaryContent({ content }: { content: unknown }) {
  const t = useTranslations('scribe')
  if (content == null) return <p className="ua-hint">{t('summary.empty')}</p>
  if (typeof content === 'string') return <Markdown source={content} />
  if (Array.isArray(content)) {
    return (
      <ul className="ua-bullets">
        {content.map((item, i) => (
          <li key={i}>{typeof item === 'string' ? item : JSON.stringify(item)}</li>
        ))}
      </ul>
    )
  }
  if (typeof content === 'object') {
    return (
      <div className="ua-summary-sections">
        {Object.entries(content as Record<string, unknown>).map(([key, value]) => (
          <div key={key}>
            <p className="ua-subhead">{humanize(key)}</p>
            <SummaryContent content={value} />
          </div>
        ))}
      </div>
    )
  }
  return <p>{String(content)}</p>
}

function humanize(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
}
