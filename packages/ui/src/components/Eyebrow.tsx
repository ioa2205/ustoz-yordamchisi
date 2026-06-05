import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export interface EyebrowProps {
  children: ReactNode
  /** Draw the hairline rule above the label (the editorial section-marker device). */
  rule?: boolean
  /** Optional running index shown in the accent before the label, e.g. "02". */
  index?: ReactNode
  className?: string
}

/**
 * The Almanac eyebrow: a Space Mono uppercase label with wide tracking, the
 * connective tissue between the marketing site and the in-app product. With
 * `rule` it sits on a hairline border — the section-marker device promoted in
 * from `components/marketing/editorial`. Server-safe.
 */
export function Eyebrow({ children, rule = false, index, className }: EyebrowProps) {
  return (
    <div className={cn(rule && 'border-t border-border pt-4', className)}>
      <p className="flex items-baseline gap-3 font-mono text-[0.7rem] uppercase leading-none tracking-[0.28em] text-muted-foreground">
        {index ? <span className="text-accent">{index}</span> : null}
        <span>{children}</span>
      </p>
    </div>
  )
}
