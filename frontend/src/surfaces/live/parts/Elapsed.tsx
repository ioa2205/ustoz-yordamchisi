'use client'

import { useEffect, useState } from 'react'
import { cx } from '@/lib/cx'
import { formatElapsed } from '../live-model'

/**
 * Time since `startedAt`, ticking each second after hydration. `now` freezes
 * the clock (previews).
 */
export function Elapsed({
  startedAt,
  now,
  className,
}: {
  startedAt: number | null
  now?: number | undefined
  className?: string | undefined
}) {
  const [tick, setTick] = useState<number | null>(null)

  useEffect(() => {
    if (now !== undefined) return
    setTick(Date.now())
    const id = window.setInterval(() => setTick(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [now])

  const current = now ?? tick
  const text = startedAt !== null && current !== null ? formatElapsed(current - startedAt) : '00:00'
  return (
    <span className={cx('yd-live-timer', className)} role="timer" aria-live="off">
      {text}
    </span>
  )
}
