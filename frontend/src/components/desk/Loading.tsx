import { cx } from '@/lib/cx'

export function Skeleton({
  width,
  height,
  radius,
  className,
}: {
  width?: string | number | undefined
  height?: string | number | undefined
  radius?: string | number | undefined
  className?: string | undefined
}) {
  return (
    <span
      className={cx('yd-skel', className)}
      style={{
        ...(width !== undefined ? { width } : {}),
        ...(height !== undefined ? { height } : {}),
        ...(radius !== undefined ? { borderRadius: radius } : {}),
      }}
      aria-hidden="true"
    />
  )
}

/** Placeholder rows while a list loads. */
export function LoadingRows({
  rows = 4,
  label,
  className,
}: {
  rows?: number | undefined
  label: string
  className?: string | undefined
}) {
  return (
    <div role="status" aria-label={label} className={className}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="yd-skel-row">
          <Skeleton width={44} height={44} radius={12} />
          <span style={{ flex: 1, display: 'grid', gap: 8 }}>
            <Skeleton width={`${Math.max(30, 66 - index * 7)}%`} />
            <Skeleton width={`${Math.max(22, 42 - index * 4)}%`} height={11} />
          </span>
        </div>
      ))}
    </div>
  )
}

/** Page-level skeleton for route loading fallbacks. */
export function PageSkeleton({
  label,
  head = true,
  className,
}: {
  label: string
  head?: boolean | undefined
  className?: string | undefined
}) {
  const body = (
    <div className="yd-card">
      <LoadingRows rows={5} label={label} />
    </div>
  )

  if (!head) return body

  return (
    <div className={className}>
      <div className="yd-skel-head" aria-hidden="true">
        <Skeleton width={110} height={12} />
        <Skeleton width="min(360px, 72%)" height={36} radius={12} />
        <Skeleton width="min(260px, 54%)" />
      </div>
      {body}
    </div>
  )
}
