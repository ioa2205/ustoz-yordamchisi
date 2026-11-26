import type { ReactNode } from 'react'
import { cx } from '@/components/desk'

export function DocSheet({
  children,
  label,
  lang,
  className,
}: {
  children: ReactNode
  label?: string | undefined
  lang?: string | undefined
  className?: string | undefined
}) {
  return (
    <article className={cx('yd-doc-sheet', className)} aria-label={label} lang={lang}>
      {children}
    </article>
  )
}
