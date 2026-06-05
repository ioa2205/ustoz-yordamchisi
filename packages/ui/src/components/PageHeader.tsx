import type { ReactNode } from 'react'
import { cn } from '../lib/cn'
import { Eyebrow } from './Eyebrow'

export interface PageHeaderProps {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  /** Mono uppercase label sitting on a hairline rule above the title. */
  eyebrow?: ReactNode
  className?: string
}

/**
 * The editorial page masthead shared across every authenticated surface: an
 * optional mono eyebrow on a hairline rule, a confident display-serif H1, and a
 * calm description. Actions hang at the baseline of the title. This is the
 * single device that makes dashboard → generator → classroom read as one piece.
 */
export function PageHeader({ title, description, actions, eyebrow, className }: PageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-6',
        className,
      )}
    >
      <div className="min-w-0 space-y-3">
        {eyebrow ? <Eyebrow rule>{eyebrow}</Eyebrow> : null}
        <h1 className="text-pretty font-display text-3xl font-medium leading-[1.08] tracking-[-0.015em] sm:text-[2.5rem]">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  )
}
