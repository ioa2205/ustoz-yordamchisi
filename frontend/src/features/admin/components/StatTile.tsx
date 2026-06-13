import type { ReactNode } from 'react'
import { cn } from '@app/ui'

export type StatTone = 'default' | 'success' | 'warning' | 'danger' | 'accent'

const TONE: Record<StatTone, string> = {
  default: 'text-foreground',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-destructive',
  accent: 'text-accent-700 dark:text-accent-200',
}

/**
 * A single dense metric in the operator console (overview stats, ops queue/db/
 * cache counts). Hairline card, mono-ish uppercase label, a confident serif
 * figure, an optional hint line, and a trailing slot for a sparkline or status
 * dot. "Color-block first, shadow rare" (§2.6): tone lives in the number, not a
 * heavy fill.
 */
export function StatTile({
  label,
  value,
  hint,
  tone = 'default',
  trailing,
  className,
}: {
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  tone?: StatTone
  /** Sparkline, status dot, or icon shown at the figure baseline. */
  trailing?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('rounded-lg border border-border bg-card p-4', className)}>
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className={cn('font-display text-[1.6rem] font-medium leading-none tabular-nums', TONE[tone])}>
          {value}
        </p>
        {trailing ? <div className="shrink-0">{trailing}</div> : null}
      </div>
      {hint ? <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}
