import { cx } from '@/lib/cx'

/** Progress bar (`ink` by default, or `amber` while the assistant generates). */
export function Progress({
  value = 0,
  indeterminate = false,
  tone = 'default',
  label,
  className,
}: {
  value?: number | undefined
  indeterminate?: boolean | undefined
  tone?: 'default' | 'assistant' | undefined
  label: string
  className?: string | undefined
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div
      className={cx('yd-progress', className)}
      data-tone={tone === 'default' ? undefined : tone}
      data-indeterminate={indeterminate ? '' : undefined}
      role="progressbar"
      aria-label={label}
      aria-valuenow={indeterminate ? undefined : pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={indeterminate ? undefined : { width: `${pct}%` }} />
    </div>
  )
}
