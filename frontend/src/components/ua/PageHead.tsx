import Link from 'next/link'
import type { ReactNode } from 'react'
import { cx } from './cx'

export interface Crumb {
  label: string
  href?: string | undefined
}

/**
 * The top of every rebuilt page: a small eyebrow (or breadcrumbs on a detail
 * page), the title, one grey line, and the page's actions on the right.
 * `compact` is for editors and workspaces, where the work below matters more
 * than the name above it.
 */
export function PageHead({
  title,
  eyebrow,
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
  eyebrow?: ReactNode
  crumbs?: Crumb[] | undefined
  /** Accessible name for the breadcrumb trail. */
  crumbsLabel?: string | undefined
  sub?: ReactNode
  /** Something before the title, e.g. a pupil's initials. */
  lead?: ReactNode
  actions?: ReactNode
  size?: 'page' | 'compact'
  titleId?: string | undefined
  className?: string | undefined
}) {
  const text = (
    <div className="ua-head-text">
      {crumbs && crumbs.length > 0 ? (
        <Crumbs items={crumbs} label={crumbsLabel} />
      ) : eyebrow ? (
        <p className="uy-eyebrow">{eyebrow}</p>
      ) : null}
      <h1 id={titleId}>{title}</h1>
      {sub ? <div className="ua-head-sub">{sub}</div> : null}
    </div>
  )

  return (
    <header className={cx('ua-head ua-in', className)} data-size={size === 'compact' ? 'compact' : undefined}>
      {lead ? (
        <div className="ua-head-lead">
          {lead}
          {text}
        </div>
      ) : (
        text
      )}
      {actions ? <div className="ua-head-actions">{actions}</div> : null}
    </header>
  )
}

export function Crumbs({ items, label }: { items: Crumb[]; label?: string | undefined }) {
  return (
    <nav className="ua-crumbs" aria-label={label}>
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
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
