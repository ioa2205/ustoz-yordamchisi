import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from '@/lib/cx'

/** Paper surface with `r20` radius and `e1` elevation (lifts to `e2` when `interactive`). */
export function Card({
  as: Tag = 'div',
  interactive = false,
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article' | undefined
  interactive?: boolean | undefined
  children: ReactNode
}) {
  return (
    <Tag
      className={cx('yd-card', className)}
      data-interactive={interactive ? '' : undefined}
      {...rest}
    >
      {children}
    </Tag>
  )
}

export function CardHead({
  title,
  sub,
  actions,
  titleId,
  className,
}: {
  title: ReactNode
  sub?: ReactNode
  actions?: ReactNode
  titleId?: string | undefined
  className?: string | undefined
}) {
  return (
    <div className={cx('yd-card-head', className)}>
      <div>
        <h2 id={titleId} className="yd-card-title">
          {title}
        </h2>
        {sub ? <p className="yd-card-sub">{sub}</p> : null}
      </div>
      {actions ? <div className="yd-card-actions">{actions}</div> : null}
    </div>
  )
}
