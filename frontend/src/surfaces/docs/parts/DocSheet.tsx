import type { ReactNode } from 'react'
import { cx } from '@/components/desk'

export function DocSheet({
  children,
  label,
  className,
}: {
  children: ReactNode
  label?: string | undefined
  className?: string | undefined
}) {
  return (
    <article className={cx('yd-doc-sheet', className)} aria-label={label}>
      {children}
    </article>
  )
}
