import type { ReactNode } from 'react'

/**
 * Editorial primitives for the marketing home page. The whole page is laid out
 * like a printed broadsheet: each major section opens on a hairline rule with a
 * running index number and a mono eyebrow sitting on that rule — a table-of-
 * contents device that gives the page its structure and rhythm. Server-safe.
 */

interface SectionMarkerProps {
  /** Running index shown in the accent, e.g. "02". */
  index: string
  /** Mono eyebrow label, e.g. "After the last bell". */
  label: string
  className?: string
}

/**
 * The rule + running-number + eyebrow that opens every section. The number is
 * the only place the accent appears in most sections, so it reads as a quiet
 * wayfinding thread rather than decoration.
 */
export function SectionMarker({ index, label, className }: SectionMarkerProps) {
  return (
    <div className={`border-t border-border pt-5 ${className ?? ''}`}>
      <div className="flex items-baseline gap-4 font-mono text-[0.7rem] uppercase tracking-[0.28em]">
        <span className="text-accent">{index}</span>
        <span className="text-muted-foreground">{label}</span>
      </div>
    </div>
  )
}

interface MarginNoteProps {
  children: ReactNode
  className?: string
}

/** Small mono marginalia used beside artifacts, like a printed caption. */
export function MarginNote({ children, className }: MarginNoteProps) {
  return (
    <p className={`font-mono text-[0.7rem] uppercase tracking-[0.18em] text-muted-foreground ${className ?? ''}`}>
      {children}
    </p>
  )
}
