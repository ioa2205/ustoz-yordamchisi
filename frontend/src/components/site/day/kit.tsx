import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'
import Link from 'next/link'
import { cx } from '@/lib/cx'
import { Reveal } from '../Reveal'

/** Flat fallback tints deliberately follow each section's time of day. */
export function dayTint(day: number) {
  const keys = [0, 0.36, 0.6, 0.82, 1]
  const colors = [
    [134, 195, 247],
    [75, 157, 240],
    [94, 152, 224],
    [48, 77, 148],
    [10, 23, 60],
  ]
  const value = Math.max(0, Math.min(1, day))
  let i = 0
  while (i < keys.length - 2 && value > keys[i + 1]!) i++
  const k = (value - keys[i]!) / (keys[i + 1]! - keys[i]!)
  return `rgb(${colors[i]!.map((v, c) => Math.round(v + (colors[i + 1]![c]! - v) * k)).join(' ')})`
}
export type DaySectionProps = {
  children: ReactNode
  day: number
  cover: number
  minute: number
  id?: string
  labelledBy?: string
  className?: string
  as?: 'section' | 'footer'
}
export function DaySection({
  children,
  day,
  cover,
  minute,
  id,
  labelledBy,
  className,
  as: Tag = 'section',
}: DaySectionProps) {
  return (
    <Tag
      id={id}
      aria-labelledby={labelledBy}
      className={cx('uyd-sec', day >= 0.66 ? 'uyd-dusk' : 'uyd-day', className)}
      data-day={day}
      data-cover={cover}
      data-min={minute}
      style={{ '--uyd-bg': dayTint(day) } as CSSProperties}
    >
      {children}
    </Tag>
  )
}
export type SheetVariant = 'default' | 'quiet' | 'lamp' | 'night' | 'solid'
export function Sheet({
  children,
  variant = 'default',
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { variant?: SheetVariant }) {
  return (
    <div className={cx('uyd-sheet', `uyd-sheet-${variant}`, className)} {...props}>
      {children}
    </div>
  )
}
export function Node({ state }: { state: 'done' | 'now' | 'next' }) {
  return <i className="uyd-node" data-s={state} aria-hidden="true" />
}
export function DayHeadline({
  lead,
  tail,
  level = 2,
  id,
}: {
  lead: string
  tail?: string | undefined
  level?: 1 | 2 | 3
  id?: string
}) {
  const Tag = ({ 1: 'h1', 2: 'h2', 3: 'h3' } as const)[level]
  return (
    <Tag id={id} className={level === 1 ? 'uyd-page-h1' : 'uyd-h2'}>
      <span className="uyd-lead">{lead}</span>
      {tail ? (
        <>
          {' '}
          <em className="uyd-tail">{tail}</em>
        </>
      ) : null}
    </Tag>
  )
}
export function ThreadLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="uyd-thread-link">
      <span>{children}</span>
      <span className="uyd-ln" aria-hidden="true" />
      <span className="uyd-nd" aria-hidden="true" />
    </Link>
  )
}
export function PageOpening({
  eyebrow,
  lead,
  tail,
  body,
  action,
  aside,
  children,
  id = 'page-title',
  ...timing
}: Omit<DaySectionProps, 'children' | 'id'> & {
  eyebrow: string
  lead: string
  tail?: string
  body?: string
  action?: ReactNode
  aside?: ReactNode
  children?: ReactNode
  id?: string
}) {
  return (
    <DaySection {...timing} className={cx('uyd-opening', timing.className)} labelledBy={id}>
      <div className="uy-wrap uyd-opening-grid">
        <Reveal className="uyd-opening-copy">
          <p className="uyd-eyebrow">{eyebrow}</p>
          <DayHeadline level={1} id={id} lead={lead} tail={tail} />
          {body ? <p className="uyd-body">{body}</p> : null}
          {action ? <div className="uyd-actions">{action}</div> : null}
          {children}
        </Reveal>
        {aside ? (
          <Reveal className="uyd-opening-aside" delay={80}>
            {aside}
          </Reveal>
        ) : null}
      </div>
    </DaySection>
  )
}
export function Vows({
  items,
  variant = 'night',
}: {
  items: readonly { name: string; text: string }[]
  variant?: SheetVariant
}) {
  return (
    <Sheet variant={variant} className="uyd-vows">
      {items.map((item, i) => (
        <Reveal key={item.name} delay={i * 100}>
          <h3>{item.name}</h3>
          <p>{item.text}</p>
        </Reveal>
      ))}
    </Sheet>
  )
}
