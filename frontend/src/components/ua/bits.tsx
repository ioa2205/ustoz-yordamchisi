import type { ReactNode } from 'react'
import { initialsOf } from '@/lib/initials'
import { cx } from './cx'

export type Tone = 'ok' | 'warn' | 'danger' | 'accent' | 'plum'

/** A small status or tag capsule. No tone = neutral. */
export function Pill({
  tone,
  icon,
  children,
  className,
  title,
}: {
  tone?: Tone | undefined
  icon?: ReactNode
  children: ReactNode
  className?: string | undefined
  title?: string | undefined
}) {
  return (
    <span className={cx('ua-chip', className)} data-tone={tone} title={title}>
      {icon}
      {children}
    </span>
  )
}

/**
 * A person as initials in a soft circle. `accent` is the everyday tone;
 * `danger` is kept for lists of pupils who need attention.
 */
export function Initials({
  name,
  tone = 'accent',
  size,
  className,
}: {
  name: string
  tone?: 'accent' | 'danger' | 'neutral' | undefined
  size?: 'sm' | 'lg' | undefined
  className?: string | undefined
}) {
  return (
    <span
      className={cx('ua-initials', className)}
      data-tone={tone === 'danger' ? undefined : tone}
      data-size={size}
      aria-hidden="true"
    >
      {initialsOf(name) || '·'}
    </span>
  )
}

export type PlateKind = 'lesson' | 'resource' | 'presentation' | 'quiz' | 'class' | 'accent' | 'ok' | 'warn' | 'plum' | 'danger'

/** A tinted square holding an icon or a short label ("9A"). */
export function Plate({
  kind,
  size,
  children,
  className,
}: {
  kind?: PlateKind | undefined
  size?: 'sm' | 'lg' | undefined
  children: ReactNode
  className?: string | undefined
}) {
  return (
    <span className={cx('ua-plate', className)} data-kind={kind} data-size={size} aria-hidden="true">
      {children}
    </span>
  )
}

export interface Stat {
  key: string
  label: string
  value: ReactNode
  /** A quiet unit or total after the number ("/ 28"). */
  unit?: ReactNode
  tone?: 'ok' | 'warn' | 'danger' | undefined
}

/** A few headline numbers, each on its own small sheet. */
export function StatStrip({ items, loading, className }: { items: Stat[]; loading?: boolean; className?: string }) {
  return (
    <dl className={cx('ua-stats ua-in', className)} aria-busy={loading || undefined}>
      {items.map((item) => (
        <div key={item.key} data-tone={item.tone}>
          <dt>{item.label}</dt>
          <dd>
            {loading ? (
              <span className="ua-skel" style={{ width: 64, height: 28, marginTop: 4 }} />
            ) : (
              <>
                {item.value}
                {item.unit ? <small>{item.unit}</small> : null}
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** A soft box for a note, a tip or a caveat. */
export function Note({
  tone,
  icon,
  children,
  className,
}: {
  tone?: 'accent' | 'ok' | 'warn' | 'danger' | undefined
  icon?: ReactNode
  children: ReactNode
  className?: string | undefined
}) {
  return (
    <div className={cx('ua-note', className)} data-tone={tone}>
      {icon}
      <div>{children}</div>
    </div>
  )
}

/** A thin bar for "6 of 12". */
export function Progress({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div className="ua-progress" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${pct}%` }} />
    </div>
  )
}
