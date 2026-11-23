import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'

export type StatTone = 'default' | 'green' | 'red' | 'amber'

export interface StatItem {
  key: string
  label: string
  value: ReactNode
  unit?: ReactNode
  tone?: StatTone | undefined
}

/** Single KPI metric card inside a `<StatRow>`. */
export function Stat({
  label,
  value,
  unit,
  tone = 'default',
  loading = false,
  className,
}: {
  label: ReactNode
  value: ReactNode
  unit?: ReactNode
  tone?: StatTone | undefined
  loading?: boolean | undefined
  className?: string | undefined
}) {
  return (
    <div className={cx('yd-stat', className)} data-tone={tone === 'default' ? undefined : tone}>
      <dt>{label}</dt>
      <dd>
        {loading ? (
          <span className="yd-skel" style={{ width: 64, height: 28 }} />
        ) : (
          <>
            <span>{value}</span>
            {unit ? <small>{unit}</small> : null}
          </>
        )}
      </dd>
    </div>
  )
}

/** Responsive row of KPI metrics, accepting either `items` or `<Stat>` children. */
export function StatRow({
  items,
  loading = false,
  children,
  className,
}: {
  items?: StatItem[] | undefined
  loading?: boolean | undefined
  children?: ReactNode
  className?: string | undefined
}) {
  return (
    <dl className={cx('yd-stat-row', className)} aria-busy={loading || undefined}>
      {items
        ? items.map((item) => (
            <Stat
              key={item.key}
              label={item.label}
              value={item.value}
              unit={item.unit}
              tone={item.tone}
              loading={loading}
            />
          ))
        : children}
    </dl>
  )
}

/** Compact SVG trend line in `--yd-sky-mid`. */
export function Sparkline({
  values,
  width = 96,
  height = 28,
  label,
  className,
}: {
  values: number[]
  width?: number | undefined
  height?: number | undefined
  label?: string | undefined
  className?: string | undefined
}) {
  if (values.length === 0) return null

  const pad = 2
  const innerW = Math.max(1, width - pad * 2)
  const innerH = Math.max(1, height - pad * 2)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min

  const points = values
    .map((v, i) => {
      const x = values.length === 1 ? width / 2 : pad + (i / (values.length - 1)) * innerW
      const y = span === 0 ? height / 2 : pad + innerH - ((v - min) / span) * innerH
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg
      className={cx('yd-sparkline', className)}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <polyline points={points} />
    </svg>
  )
}
