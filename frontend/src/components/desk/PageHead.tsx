import Link from 'next/link'
import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cx } from '@/lib/cx'

export interface Crumb {
  label: string
  href?: string | undefined
}

export function Crumbs({
  items,
  label,
}: {
  items: Crumb[]
  label?: string | undefined
}) {
  return (
    <nav className="yd-crumbs" aria-label={label}>
      <ol>
        {items.map((item, index) => {
          const last = index === items.length - 1
          return (
            <li key={`${item.label}-${index}`}>
              {item.href && !last ? (
                <Link href={item.href}>{item.label}</Link>
              ) : (
                <span aria-current={last ? 'page' : undefined}>{item.label}</span>
              )}
              {!last ? <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" /> : null}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/**
 * Top of a desk surface: optional breadcrumbs, two-tone heading (`title` + `soft`),
 * subtitle, optional lead element (e.g. avatar/mark), and right-aligned actions.
 */
export function PageHead({
  title,
  soft,
  crumbs,
  crumbsLabel,
  sub,
  lead,
  actions,
  size = 'page',
  titleId,
  className,
}: {
  title: ReactNode
  soft?: ReactNode
  crumbs?: Crumb[] | undefined
  crumbsLabel?: string | undefined
  sub?: ReactNode
  lead?: ReactNode
  actions?: ReactNode
  size?: 'display' | 'page' | 'compact' | undefined
  titleId?: string | undefined
  className?: string | undefined
}) {
  const text = (
    <div className="yd-pagehead-text">
      {crumbs && crumbs.length > 0 ? <Crumbs items={crumbs} label={crumbsLabel} /> : null}
      <h1 id={titleId} className="yd-pagehead-title">
        <span>{title}</span>
        {soft ? (
          <>
            {' '}
            <span className="yd-soft">{soft}</span>
          </>
        ) : null}
      </h1>
      {sub ? <p className="yd-pagehead-sub">{sub}</p> : null}
    </div>
  )

  return (
    <header
      className={cx('yd-pagehead', className)}
      data-size={size === 'page' ? undefined : size}
    >
      {lead ? (
        <div className="yd-pagehead-lead">
          {lead}
          {text}
        </div>
      ) : (
        text
      )}
      {actions ? <div className="yd-pagehead-actions">{actions}</div> : null}
    </header>
  )
}
