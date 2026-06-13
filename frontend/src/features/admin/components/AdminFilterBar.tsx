import type { ReactNode } from 'react'
import { cn } from '@app/ui'

/**
 * The sticky filter row shared by the dense list surfaces (users, audit). Glass
 * chrome so rows scroll legibly beneath it, pinned just under the 56px admin
 * header. Wraps to multiple lines on narrow viewports so every control stays
 * reachable at 360px.
 */
export function AdminFilterBar({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'glass-chrome sticky top-14 z-20 flex flex-wrap items-center gap-2 border-b border-border/70 px-1 py-3',
        className,
      )}
    >
      {children}
    </div>
  )
}
