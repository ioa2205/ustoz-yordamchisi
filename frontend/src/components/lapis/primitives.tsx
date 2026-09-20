import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'

/**
 * Lapis & Gold primitives — see project-documentation/design-lapis-and-gold.md.
 *
 * Every one of these is a server component. Nothing here starts hidden, nothing
 * animates on scroll, and nothing draws a border. Structure comes from tonal
 * planes, lapis-tinted shadow, space, and gold strapwork (doc S6.1).
 */

type Tone = 'ground' | 'plane-1' | 'plane-2' | 'plane-3' | 'lapis'

const TONE_BG: Record<Tone, string> = {
  ground: 'bg-[hsl(var(--ground))]',
  'plane-1': 'bg-[hsl(var(--plane-1))]',
  'plane-2': 'bg-[hsl(var(--plane-2))]',
  'plane-3': 'bg-[hsl(var(--plane-3))]',
  // A large-area fill only. Text on it is always ink-hi, never ground (doc S4.3).
  lapis: 'bg-[hsl(var(--lapis))] text-[hsl(var(--ink-hi))]',
}

/**
 * The tonal panel. The entire layout is built from these.
 *
 * Planes tessellate: they touch edge to edge with no gutter, and the tonal
 * shift *is* the boundary. That is how tilework works, and it is why we never
 * need a border.
 */
export function Plane({
  tone = 'plane-1',
  lift = false,
  as: Tag = 'div',
  className,
  children,
}: {
  tone?: Tone
  /** Raise the plane with a lapis-tinted shadow. Never a neutral black one. */
  lift?: boolean
  as?: 'div' | 'section' | 'article' | 'li' | 'aside'
  className?: string
  children: ReactNode
}) {
  return (
    <Tag
      className={cx(
        TONE_BG[tone],
        lift && 'shadow-[var(--shadow-plane)]',
        className,
      )}
    >
      {children}
    </Tag>
  )
}

/**
 * Gold strapwork — geometric rules borrowed from the pattern language.
 *
 * A strap may cross a composition or underline a phrase. It may never enclose
 * content: that is the line between strapwork and a border (doc S6.1).
 */
export function Strapwork({
  orientation = 'horizontal',
  weight = 1,
  inset = false,
  className,
}: {
  orientation?: 'horizontal' | 'vertical'
  weight?: 1 | 2 | 3
  /** Pull the strap in from the edges so it reads as a mark, not a divider. */
  inset?: boolean
  className?: string
}) {
  const horizontal = orientation === 'horizontal'
  return (
    <span
      aria-hidden
      className={cx(
        'block bg-[hsl(var(--mark))]',
        horizontal ? 'w-full' : 'h-full',
        inset && (horizontal ? 'mx-auto max-w-[8rem]' : 'my-auto max-h-[8rem]'),
        className,
      )}
      style={horizontal ? { height: weight } : { width: weight }}
    />
  )
}

/**
 * The ancestral voice — Cormorant italic, the carved portal inscription.
 *
 * Hard-limited to three appearances per page (doc S5.1). Scarcity is the whole
 * reason it lands; used a fourth time it becomes decoration.
 */
export function Inscription({
  children,
  cite,
  className,
}: {
  children: ReactNode
  cite?: string
  className?: string
}) {
  return (
    <figure className={cx('max-w-[46ch]', className)}>
      <blockquote className="inscription text-[hsl(var(--ink-hi))]">
        {children}
      </blockquote>
      {cite ? (
        <figcaption className="label mt-6 text-[hsl(var(--mark))]">{cite}</figcaption>
      ) : null}
    </figure>
  )
}

/**
 * A section marker. Numbered ONLY where the order is real information — a
 * sequence the reader has to follow. Everywhere else it takes a plain label,
 * because numbering things that are not a sequence is decoration (doc S13).
 */
export function Movement({
  label,
  index,
  className,
}: {
  label: string
  /** Supply only when the section genuinely is step N of an ordered process. */
  index?: string
  className?: string
}) {
  return (
    <p className={cx('label flex items-center gap-3 text-[hsl(var(--mark))]', className)}>
      {index ? <span className="data text-[hsl(var(--ink-low))]">{index}</span> : null}
      {label}
    </p>
  )
}

/**
 * The generative mark. Turquoise is reserved for AI surfaces — and it never
 * carries the meaning alone, so the label always ships with it (doc S4.3).
 */
export function Generative({ label }: { label: string }) {
  return (
    <span className="label inline-flex items-center gap-2 text-[hsl(var(--turq))]">
      <svg viewBox="0 0 12 12" className="size-3" aria-hidden focusable="false">
        <path
          d="M6 0 L7.4 4.6 L12 6 L7.4 7.4 L6 12 L4.6 7.4 L0 6 L4.6 4.6 Z"
          fill="currentColor"
        />
      </svg>
      {label}
    </span>
  )
}
