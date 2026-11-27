'use client'

import { cx } from '@/lib/cx'

export function formatElapsed(ms: number): string {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return h > 0 ? `${h}:${mm}` : mm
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
