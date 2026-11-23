import { cx } from '@/lib/cx'

/** The amber dot: the assistant's mark. Reserved strictly for assistant cues. */
export function Spark({
  size = 'md',
  className,
}: {
  size?: 'sm' | 'md' | 'lg' | undefined
  className?: string | undefined
}) {
  return (
    <span
      className={cx('yd-spark', className)}
      data-size={size === 'md' ? undefined : size}
      aria-hidden="true"
    />
  )
}
