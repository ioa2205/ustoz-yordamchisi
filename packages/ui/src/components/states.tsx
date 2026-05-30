import type { ReactNode } from 'react'
import { AlertCircle, Inbox, Loader2 } from 'lucide-react'
import { Button } from '../primitives/button'
import { Skeleton } from '../primitives/skeleton'
import { cn } from '../lib/cn'

export interface StateProps {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
}

export function EmptyState({ title, description, action, className }: StateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-lg border border-dashed p-8 text-center', className)}>
      <Inbox className="mb-3 size-8 text-muted-foreground" aria-hidden="true" />
      <h2 className="text-base font-semibold">{title}</h2>
      {description ? <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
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
    <div className={cn('flex flex-col items-center justify-center rounded-lg border border-destructive/30 bg-destructive/5 p-8 text-center', className)}>
      <AlertCircle className="mb-3 size-8 text-destructive" aria-hidden="true" />
      <h2 className="text-base font-semibold">{title}</h2>
      {description ? <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p> : null}
      {reference ? <p className="mt-2 font-mono text-xs text-muted-foreground">Reference: {reference}</p> : null}
      <div className="mt-4 flex items-center gap-2">
        {onRetry ? <Button onClick={onRetry}>{retryLabel}</Button> : null}
        {action}
      </div>
    </div>
  )
}

export function LoadingState({
  title = 'Loading',
  description,
  className,
}: Partial<StateProps>) {
  return (
    <div className={cn('space-y-4 rounded-lg border bg-card p-6', className)}>
      <div className="flex items-center gap-2 text-sm font-medium">
        <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
        {title}
      </div>
      {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      <div className="grid gap-3">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-20 w-full" />
      </div>
    </div>
  )
}
