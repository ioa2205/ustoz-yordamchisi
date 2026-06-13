import type { ElementType, ReactNode } from 'react'
import { cx } from './cx'

/**
 * Shared section header — a small mono eyebrow + a Fraunces display heading +
 * optional lede. Consolidates the heading pattern that every marketing section
 * repeats, and replaces the heavy "01 — AFTER THE LAST BELL" broadsheet index
 * device with a quieter, modern eyebrow (a single accent dot) so the page reads
 * as a luminous product canvas, not a newspaper. Server-safe.
 */

export type EyebrowTone = 'accent' | 'ai' | 'muted'

const DOT: Record<EyebrowTone, string> = {
  accent: 'bg-accent',
  ai: 'bg-ai',
  muted: 'bg-muted-foreground/50',
}

/** Mono micro-label with a tiny tone dot. The system's section kicker. */
export function Eyebrow({
  children,
  tone = 'accent',
  className,
}: {
  children: ReactNode
  tone?: EyebrowTone
  className?: string
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-2.5 font-mono text-eyebrow uppercase tracking-[0.18em] text-muted-foreground',
        className,
      )}
    >
      <span aria-hidden className={cx('size-1.5 shrink-0 rounded-full', DOT[tone])} />
      {children}
    </span>
  )
}

export function SectionHeading({
  eyebrow,
  eyebrowTone = 'accent',
  title,
  subtitle,
  align = 'left',
  as: Heading = 'h2',
  className,
  titleClassName,
}: {
  eyebrow?: ReactNode
  eyebrowTone?: EyebrowTone
  title: ReactNode
  subtitle?: ReactNode
  align?: 'left' | 'center'
  as?: ElementType
  className?: string
  titleClassName?: string
}) {
  // The size/leading either comes from `titleClassName` (so the caller fully
  // owns it, with no tailwind-merge needed) or falls back to the section default.
  const titleSize = titleClassName ?? 'text-[2rem] leading-[1.06] sm:text-4xl lg:text-[2.85rem]'

  return (
    <div className={cx(align === 'center' && 'mx-auto flex flex-col items-center text-center', className)}>
      {eyebrow ? <Eyebrow tone={eyebrowTone}>{eyebrow}</Eyebrow> : null}
      <Heading
        className={cx(
          'mt-5 text-balance font-serif tracking-[-0.02em] text-foreground',
          titleSize,
        )}
      >
        {title}
      </Heading>
      {subtitle ? (
        <p
          className={cx(
            'mt-5 max-w-[54ch] text-pretty text-lg leading-relaxed text-muted-foreground',
            align === 'center' && 'mx-auto',
          )}
        >
          {subtitle}
        </p>
      ) : null}
    </div>
  )
}
