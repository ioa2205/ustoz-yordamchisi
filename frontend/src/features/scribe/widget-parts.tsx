'use client'

import { useEffect, useState } from 'react'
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

export function LevelMeter({ level, className }: { level: number; className?: string }) {
  const pct = Math.min(100, Math.round(level * 140))
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)} aria-hidden>
      <div
        className="h-full rounded-full bg-accent-500 transition-[width] duration-100"
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

const CONNECTION_META: Record<ScribeConnection, { label: string; dot: string }> = {
  idle: { label: 'Idle', dot: 'bg-muted-foreground' },
  connecting: { label: 'Connecting', dot: 'bg-warning animate-pulse' },
  live: { label: 'Live', dot: 'bg-success' },
  reconnecting: { label: 'Reconnecting', dot: 'bg-warning animate-pulse' },
  offline: { label: 'Offline', dot: 'bg-destructive' },
}

export function ConnectionBadge({ connection }: { connection: ScribeConnection }) {
  const meta = CONNECTION_META[connection]
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span className={cn('size-2 rounded-full', meta.dot)} />
      {meta.label}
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
}: {
  phase: ScribePhase
  busy?: boolean
  onBookmark: () => void
  onTogglePause: () => void
  onEnd: () => void
  size?: 'default' | 'sm'
}) {
  const paused = phase === 'paused'
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size={size} onClick={onBookmark} disabled={busy}>
        <Bookmark className="mr-1 size-4" />
        Bookmark
      </Button>
      <Button variant="outline" size={size} onClick={onTogglePause} disabled={busy}>
        {paused ? <Play className="mr-1 size-4" /> : <Pause className="mr-1 size-4" />}
        {paused ? 'Resume' : 'Pause'}
      </Button>
      <Button variant="destructive" size={size} onClick={onEnd} disabled={busy}>
        <Square className="mr-1 size-4" />
        End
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
  if (content == null) return <p className="text-sm text-muted-foreground">No summary content.</p>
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
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {humanize(key)}
            </p>
            <div className="mt-1">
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
