'use client'

import { useId, useState } from 'react'
import type { TrendPoint } from '../../api/types'

interface AreaChartProps {
  points: TrendPoint[]
  height?: number
  /** Formats the y value in the tooltip (e.g. USD, integer). */
  formatValue?: (v: number) => string
  /** Formats the x date label. */
  formatDate?: (iso: string) => string
  className?: string
  ariaLabel?: string
}

const PAD = { top: 8, right: 8, bottom: 22, left: 40 }

/**
 * Dependency-free responsive area chart for trend series. Renders an SVG with a
 * gradient fill, gridlines, axis ticks, and a hover crosshair + tooltip. Uses a
 * 0..1000 viewBox width and `preserveAspectRatio` so it scales to its container.
 */
export function AreaChart({
  points,
  height = 280,
  formatValue = (v) => String(Math.round(v)),
  formatDate = (iso) => iso.slice(5),
  className,
  ariaLabel = 'trend chart',
}: AreaChartProps) {
  const gradientId = useId()
  const [hover, setHover] = useState<number | null>(null)

  if (points.length < 2) {
    return (
      <div
        className={className}
        style={{ height }}
        role="img"
        aria-label={`${ariaLabel} (no data)`}
      />
    )
  }

  const W = 1000
  const H = height
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom

  const values = points.map((p) => p.value)
  const max = Math.max(...values, 0)
  const min = Math.min(...values, 0)
  const span = max - min || 1
  const stepX = innerW / (points.length - 1)

  const xy = points.map((p, i) => {
    const x = PAD.left + i * stepX
    const y = PAD.top + innerH - ((p.value - min) / span) * innerH
    return [x, y] as const
  })
  const line = xy.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L${(PAD.left + innerW).toFixed(1)} ${PAD.top + innerH} L${PAD.left} ${PAD.top + innerH} Z`

  // Sparse x ticks: first, middle, last.
  const tickIdx = [0, Math.floor((points.length - 1) / 2), points.length - 1]
  const yTicks = [min, min + span / 2, max]
  const hoverXY = hover !== null ? xy[hover] : undefined
  const hoverPoint = hover !== null ? points[hover] : undefined

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height={H}
        preserveAspectRatio="none"
        role="img"
        aria-label={ariaLabel}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const relX = ((e.clientX - rect.left) / rect.width) * W
          const idx = Math.round((relX - PAD.left) / stepX)
          setHover(Math.max(0, Math.min(points.length - 1, idx)))
        }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
          </linearGradient>
        </defs>

        {yTicks.map((v, i) => {
          const y = PAD.top + innerH - ((v - min) / span) * innerH
          return (
            <g key={i}>
              <line
                x1={PAD.left}
                y1={y}
                x2={W - PAD.right}
                y2={y}
                stroke="currentColor"
                className="text-border"
                strokeWidth={0.5}
              />
              <text x={PAD.left - 6} y={y + 3} textAnchor="end" className="fill-muted-foreground text-[10px]">
                {formatValue(v)}
              </text>
            </g>
          )
        })}

        <path d={area} fill={`url(#${gradientId})`} />
        <path
          d={line}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />

        {tickIdx.map((i) => {
          const c = xy[i]
          const pt = points[i]
          if (!c || !pt) return null
          return (
            <text
              key={i}
              x={c[0]}
              y={H - 6}
              textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}
              className="fill-muted-foreground text-[10px]"
            >
              {formatDate(pt.date)}
            </text>
          )
        })}

        {hoverXY && (
          <g>
            <line
              x1={hoverXY[0]}
              y1={PAD.top}
              x2={hoverXY[0]}
              y2={PAD.top + innerH}
              stroke="var(--accent)"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              opacity={0.5}
            />
            <circle cx={hoverXY[0]} cy={hoverXY[1]} r={3.5} fill="var(--accent)" />
          </g>
        )}
      </svg>

      {hoverPoint && (
        <p className="mt-1 text-center text-xs text-muted-foreground" aria-live="polite">
          <span className="font-medium text-foreground">{formatValue(hoverPoint.value)}</span>
          {' · '}
          {formatDate(hoverPoint.date)}
        </p>
      )}
    </div>
  )
}
