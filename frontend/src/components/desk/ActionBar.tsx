import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'

/** Sticky bottom action bar on phones; flows inline from 760px up. */
export function ActionBar({
  label,
  children,
  className,
}: {
  label: string
  children: ReactNode
  className?: string | undefined
}) {
  return (
    <div className={cx('yd-actionbar', className)} role="toolbar" aria-label={label}>
      {children}
    </div>
  )
}
