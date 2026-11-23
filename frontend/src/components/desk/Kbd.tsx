import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'

/** Keyboard shortcut keycap. */
export function Kbd({
  children,
  className,
}: {
  children: ReactNode
  className?: string | undefined
}) {
  return <kbd className={cx('yd-kbd', className)}>{children}</kbd>
}
