'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Bookmark, Pause, Play, Square } from 'lucide-react'
import { Button, cn } from '@app/ui'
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
  return <span className={cn('font-mono tabular-nums', className)}>{formatElapsed(elapsed)}</span>
}

const LEVEL_SEGMENTS = 24

/**
 * A calm segmented input meter — an equalizer of hairline bars filling left to
 * right with the smoothed mic level. Decorative (the live transcript is the real
 * signal), so it's `aria-hidden`; only color transitions, which is reduced-motion
 * safe.
 */
export function LevelMeter({ level, className }: { level: number; className?: string }) {
  const lit = Math.min(LEVEL_SEGMENTS, Math.round(Math.min(1, level * 1.4) * LEVEL_SEGMENTS))
  return (
    <div className={cn('flex items-center gap-[3px]', className)} aria-hidden>
      {Array.from({ length: LEVEL_SEGMENTS }).map((_, i) => (
        <span
          key={i}
          className={cn(
            'h-3.5 flex-1 rounded-full transition-colors duration-75',
            i < lit ? (i > LEVEL_SEGMENTS - 4 ? 'bg-warning' : 'bg-primary') : 'bg-muted',
          )}
        />
      ))}
    </div>
  )
}

const CONNECTION_META: Record<ScribeConnection, { key: string; dot: string; ring: string; pulse: boolean }> = {
  idle: { key: 'idle', dot: 'bg-muted-foreground', ring: 'border-border', pulse: false },
  connecting: { key: 'connecting', dot: 'bg-warning', ring: 'border-warning/50', pulse: true },
  live: { key: 'live', dot: 'bg-success', ring: 'border-success/45', pulse: false },
  reconnecting: { key: 'reconnecting', dot: 'bg-warning', ring: 'border-warning/55', pulse: true },
  offline: { key: 'offline', dot: 'bg-destructive', ring: 'border-destructive/55', pulse: false },
}

/**
 * Always-legible connection pill: a colored status dot on a tinted hairline
 * border, with a foreground-color label so it passes AA in every state. Pulses
 * (motion-reduce safe) only while connecting / reconnecting.
 */
export function ConnectionBadge({
  connection,
  className,
}: {
  connection: ScribeConnection
  className?: string
}) {
  const t = useTranslations('scribe')
  const meta = CONNECTION_META[connection]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border bg-card/70 px-2.5 py-1 text-xs font-medium text-foreground/85',
        meta.ring,
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <span className={cn('size-2 rounded-full', meta.dot, meta.pulse && 'animate-pulse motion-reduce:animate-none')} />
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
  // Mobile: buttons stretch to fill the thumb zone; desktop: natural width.
  const grow = 'flex-1 sm:flex-none'
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Button variant="outline" size={size} onClick={onBookmark} disabled={busy} className={grow}>
        <Bookmark className="size-4" />
        {t('controls.bookmark')}
      </Button>
      <Button variant="outline" size={size} onClick={onTogglePause} disabled={busy} className={grow}>
        {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
        {paused ? t('controls.resume') : t('controls.pause')}
      </Button>
      <Button variant="destructive" size={size} onClick={onEnd} disabled={busy} className={grow}>
        <Square className="size-4" />
        {t('controls.end')}
      </Button>
    </div>
  )
}

/**
 * Tolerant renderer for an AI summary `content` JSON of unknown exact shape:
 * strings render as markdown, string arrays as bullet lists, and nested
 * objects recurse — so it degrades gracefully whatever the summary schema is.
 */
export function SummaryContent({ content }: { content: unknown }) {
  const t = useTranslations('scribe')
  if (content == null) return <p className="text-sm text-muted-foreground">{t('summary.empty')}</p>
  if (typeof content === 'string') return <Markdown source={content} />
  if (Array.isArray(content)) {
    return (
      <ul className="ml-5 list-disc space-y-1 text-sm">
        {content.map((item, i) => (
          <li key={i}>{typeof item === 'string' ? item : JSON.stringify(item)}</li>
        ))}
      </ul>
    )
  }
  if (typeof content === 'object') {
    return (
      <div className="space-y-3">
        {Object.entries(content as Record<string, unknown>).map(([key, value]) => (
          <div key={key}>
            <p className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {humanize(key)}
            </p>
            <div className="mt-1.5">
              <SummaryContent content={value} />
            </div>
          </div>
        ))}
      </div>
    )
  }
  return <p className="text-sm">{String(content)}</p>
}

function humanize(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
}
