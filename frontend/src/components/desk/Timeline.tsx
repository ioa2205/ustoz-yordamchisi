import Link from 'next/link'
import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'

/** Vertical list of chronological items (`<TimelineRow>`). */
export function Timeline({
  children,
  className,
}: {
  children: ReactNode
  className?: string | undefined
}) {
  return <ol className={cx('yd-timeline', className)}>{children}</ol>
}

export function TimelineRow({
  time,
  title,
  meta,
  status,
  state = 'upcoming',
  href,
  className,
}: {
  time: ReactNode
  title: ReactNode
  meta?: ReactNode
  status?: ReactNode
  state?: 'past' | 'now' | 'upcoming' | undefined
  href?: string | undefined
  className?: string | undefined
}) {
  return (
    <li className={cx('yd-timeline-row', className)} data-state={state}>
      <span className="yd-timeline-time">{time}</span>
      <div className="yd-timeline-body">
        {href ? (
          <Link href={href} prefetch={false} className="yd-timeline-title">
            {title}
          </Link>
        ) : (
          <span className="yd-timeline-title">{title}</span>
        )}
        {meta ? <span className="yd-timeline-meta">{meta}</span> : null}
      </div>
      {status ? <div className="yd-timeline-status">{status}</div> : null}
    </li>
  )
}
