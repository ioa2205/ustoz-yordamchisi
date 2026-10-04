'use client'

import { useDay } from './sky-driver'

export function DayRail() {
  const { count, index, tone } = useDay()
  if (count < 3) return null
  return (
    <div className="uyd-rail" data-tone={tone} aria-hidden="true">
      <ol>
        <li className="uyd-fill" style={{ height: `${index * 48}px` }} />
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <i className="uyd-node" data-s={i < index ? 'done' : i === index ? 'now' : 'next'} />
          </li>
        ))}
      </ol>
    </div>
  )
}
