'use client'

import { useId } from 'react'

/** Window panes copied from landing `SunLight.tsx` without animation or leaves. */
const PANES: readonly [number, number][] = [
  [1120, 40],
  [1470, 40],
  [1120, 500],
  [1470, 500],
]

/**
 * Static warm window light for Today's header (§5.1, §10 P6).
 * Uses CSS gradient below 760px and static SVG panes from 760px up;
 * colours come exclusively from `--yd-light-1` and `--yd-light-2`.
 */
export function WindowLight() {
  const uid = useId().replace(/:/g, '')
  const glowId = `yd-tl-glow-${uid}`
  const edgeId = `yd-tl-edge-${uid}`
  const panesId = `yd-tl-panes-${uid}`

  return (
    <div className="yd-today-light" aria-hidden="true">
      <div className="yd-today-light-grad" />
      <svg
        className="yd-today-light-svg"
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMaxYMin slice"
        focusable="false"
      >
        <defs>
          <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="38" />
          </filter>
          <filter id={edgeId} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <g id={panesId}>
            {PANES.map(([x, y]) => (
              <rect key={`${x}-${y}`} x={x} y={y} width="320" height="430" rx="6" />
            ))}
          </g>
        </defs>
        <g transform="matrix(1 0 -.42 1 0 0)">
          <use href={`#${panesId}`} fill="var(--yd-light-1)" opacity=".9" filter={`url(#${glowId})`} />
          <use href={`#${panesId}`} fill="var(--yd-light-2)" filter={`url(#${edgeId})`} />
        </g>
      </svg>
    </div>
  )
}
