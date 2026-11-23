import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'

export type ChipTone = 'neutral' | 'sky' | 'green' | 'amber' | 'red'

/** Small status or metadata capsule, or an 8px dot + label when `dot` is true. */
export function Chip({
  tone = 'neutral',
  dot = false,
  icon,
  children,
  title,
  className,
}: {
  tone?: ChipTone | undefined
  dot?: boolean | undefined
  icon?: ReactNode
  children: ReactNode
  title?: string | undefined
  className?: string | undefined
}) {
  return (
    <span
      className={cx('yd-chip', className)}
      data-tone={tone === 'neutral' ? undefined : tone}
      data-variant={dot ? 'dot' : undefined}
      title={title}
    >
      {dot ? <span className="yd-chip-dot" aria-hidden="true" /> : null}
      {icon}
      <span>{children}</span>
    </span>
  )
}
