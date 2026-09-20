import type { ReactNode } from 'react'
import { Eyebrow } from '@app/ui'
import { cx } from '@/lib/cx'

/**
 * The admin masthead (plan.md §10). A compact take on the app's editorial
 * PageHeader — mono eyebrow on a hairline rule, a confident display-serif title,
 * a calm description, and trailing actions — tuned denser for the operator
 * console so it reads as one piece with the teacher app while staying utilitarian.
 */
export function AdminPageHeader({
  title,
  eyebrow,
  description,
  actions,
  className,
}: {
  title: ReactNode
  eyebrow?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cx(
        'flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6',
        className,
      )}
    >
      <div className="min-w-0 space-y-2">
        {eyebrow ? <Eyebrow rule>{eyebrow}</Eyebrow> : null}
        <h1 className="text-pretty font-display text-2xl font-medium leading-[1.1] tracking-[-0.015em] sm:text-[1.75rem]">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">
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
