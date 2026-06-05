import type { ReactNode } from 'react'
import { AlertCircle, Inbox } from 'lucide-react'
import { Button } from '../primitives/button'
import { Skeleton } from '../primitives/skeleton'
import { cn } from '../lib/cn'

export interface StateProps {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  /**
   * Override the default glyph with a rendered element, e.g.
   * `icon={<CalendarClock className="size-5" />}`. Pass an element (not a
   * component reference) so it serializes across the RSC boundary — Server
   * Components can render `EmptyState`, but a Client Component can't receive a
   * bare component function as a prop.
   */
  icon?: ReactNode
  className?: string
}

/**
 * An inviting empty state in the Almanac voice: a softly accent-tinted glyph
 * chip, a display-serif line, then one clear first action. Restrained enough to
 * drop inline inside a card (pass `className="border-0 bg-transparent p-2"`).
 */
export function EmptyState({ title, description, action, icon, className }: StateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-border bg-card px-6 py-12 text-center',
        className,
      )}
    >
      <span className="mb-5 flex size-12 items-center justify-center rounded-full bg-accent-100 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200">
        {icon ?? <Inbox className="size-5" aria-hidden={true} />}
      </span>
      <h2 className="font-display text-xl font-medium tracking-[-0.01em]">{title}</h2>
      {description ? (
        <p className="mt-2 max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  )
}

export interface ErrorStateProps extends StateProps {
  reference?: string
  onRetry?: () => void
  retryLabel?: string
}

export function ErrorState({
  title,
  description,
  action,
  reference,
  onRetry,
  retryLabel = 'Reload',
  className,
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-destructive/25 bg-destructive/5 px-6 py-12 text-center',
        className,
      )}
    >
      <span className="mb-5 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertCircle className="size-5" aria-hidden="true" />
      </span>
      <h2 className="font-display text-xl font-medium tracking-[-0.01em]">{title}</h2>
      {description ? (
        <p className="mt-2 max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      ) : null}
      {reference ? (
        <p className="mt-3 font-mono text-[0.7rem] uppercase tracking-[0.18em] text-muted-foreground">
          Ref · {reference}
        </p>
      ) : null}
      {onRetry || action ? (
        <div className="mt-6 flex items-center gap-2">
          {onRetry ? <Button onClick={onRetry}>{retryLabel}</Button> : null}
          {action}
        </div>
      ) : null}
    </div>
  )
}

/**
 * Skeleton-led loading surface. Leads with the silhouette of content rather
 * than a spinner; an optional mono eyebrow names what's loading for screen
 * readers and impatient eyes.
 */
export function LoadingState({
  title,
  description,
  className,
}: Partial<StateProps>) {
  return (
    <div
      className={cn('space-y-4 rounded-xl border border-border bg-card p-6', className)}
      role="status"
      aria-busy="true"
    >
      {title ? (
        <p className="font-mono text-[0.7rem] uppercase tracking-[0.28em] text-muted-foreground">
          {title}
        </p>
      ) : null}
      {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      <div className="grid gap-3">
        <Skeleton className="h-5 w-2/5" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  )
}
