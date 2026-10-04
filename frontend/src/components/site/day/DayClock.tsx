'use client'

import { useDay } from './sky-driver'

export function DayClock() {
  const { clock } = useDay()
  return (
    <span className="uyd-clock" aria-hidden="true">
      <b>{clock}</b>
    </span>
  )
}
