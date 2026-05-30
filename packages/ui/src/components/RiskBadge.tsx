'use client'

import * as React from 'react'
import { cn } from '../lib/cn'
import { Tooltip, TooltipContent, TooltipTrigger } from '../primitives/tooltip'

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'

export interface RiskSubScore {
  label: string
  value: number | null
}

export interface RiskBadgeProps {
  level: RiskLevel
  /** Composite score (0–100), shown next to the level. */
  score?: number | null
  /** Localized level label; falls back to the raw level. */
  label?: string
  /** Sub-scores listed in the tooltip. */
  subScores?: RiskSubScore[]
  /** Tooltip heading (e.g. "Risk breakdown"). */
  tooltipTitle?: string
  className?: string
  size?: 'sm' | 'md'
}

const LEVEL_CLASS: Record<RiskLevel, string> = {
  LOW: 'bg-success text-success-foreground',
  MEDIUM: 'bg-warning text-warning-foreground',
  HIGH: 'bg-destructive text-destructive-foreground',
  CRITICAL: 'bg-destructive text-destructive-foreground ring-2 ring-destructive/40',
}

/**
 * Risk-level pill. Composes the Badge look with a tooltip that lists the
 * contributing sub-scores. Pulses briefly when the level changes (e.g. after a
 * risk recompute) to draw the eye.
 */
export function RiskBadge({
  level,
  score,
  label,
  subScores,
  tooltipTitle,
  className,
  size = 'md',
}: RiskBadgeProps) {
  const [pulse, setPulse] = React.useState(false)
  const prevLevel = React.useRef<RiskLevel>(level)

  React.useEffect(() => {
    if (prevLevel.current !== level) {
      prevLevel.current = level
      setPulse(true)
      const t = setTimeout(() => setPulse(false), 900)
      return () => clearTimeout(t)
    }
    return undefined
  }, [level])

  const pill = (
    <span
      data-risk-level={level}
      className={cn(
        'inline-flex items-center gap-1 rounded-md border border-transparent font-semibold transition-colors',
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs',
        LEVEL_CLASS[level],
        pulse && 'animate-pulse',
        className,
      )}
    >
      {label ?? level}
      {score !== null && score !== undefined ? (
        <span className="opacity-80">{Math.round(score)}</span>
      ) : null}
    </span>
  )

  if (!subScores?.length && !tooltipTitle) return pill

  return (
    <Tooltip>
      <TooltipTrigger asChild>{pill}</TooltipTrigger>
      <TooltipContent className="max-w-xs">
        {tooltipTitle ? <p className="mb-1 font-medium">{tooltipTitle}</p> : null}
        <ul className="space-y-0.5 text-xs">
          {subScores?.map((s) => (
            <li key={s.label} className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">{s.label}</span>
              <span className="tabular-nums">{s.value ?? '—'}</span>
            </li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  )
}
