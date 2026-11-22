import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'

/**
 * The opening of every inner page: the same shaded wall as the home hero, with
 * the light of another hour falling across it (`light`), the page's headline
 * on the left and one product object (`aside`) on the right. `children` sit in
 * the frame below the copy (the pricing plans, the product day strip).
 * `plain` drops the wall for reading pages (privacy, terms).
 */
export function PageHead({
  id,
  eyebrow,
  title,
  body,
  actions,
  note,
  light,
  aside,
  plain = false,
  className,
  children,
}: {
  id: string
  eyebrow: string
  title: ReactNode
  body?: ReactNode
  actions?: ReactNode
  note?: ReactNode
  light?: ReactNode
  aside?: ReactNode
  plain?: boolean
  className?: string
  children?: ReactNode
}) {
  return (
    <section
      className={cx('lp-ph', plain && 'lp-ph-plain', aside != null && 'lp-ph-has-aside', className)}
      aria-labelledby={id}
    >
      {light}
      <div className="lp-frame lp-ph-in">
        <div className="lp-ph-copy">
          <span className="lp-kick">{eyebrow}</span>
          <h1 className="lp-h1 lp-ph-t" id={id}>
            {title}
          </h1>
          {body ? <p className="lp-lede">{body}</p> : null}
          {actions ? <div className="lp-actions">{actions}</div> : null}
          {note}
        </div>
        {aside ? <div className="lp-ph-aside">{aside}</div> : null}
        {children ? <div className="lp-ph-below">{children}</div> : null}
      </div>
    </section>
  )
}

/** A two-tone headline from a site `lead`/`tail` pair: the tail is the grey half. */
export function TwoTone({ lead, tail, flip = false }: { lead: string; tail: string; flip?: boolean }) {
  return flip ? (
    <>
      <span className="lp-soft">{lead}</span> {tail}
    </>
  ) : (
    <>
      {lead} <span className="lp-soft">{tail}</span>
    </>
  )
}
