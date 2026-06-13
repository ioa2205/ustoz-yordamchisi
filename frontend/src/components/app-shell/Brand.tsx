'use client'

import Link from 'next/link'
import { cn } from '@app/ui'

/**
 * The "Ustoz Yordamchisi" brand lockup — a cobalt-gradient "U" mark plus an
 * optional serif wordmark. Shared by the desktop sidebar rail, the mobile top
 * bar, and the mobile "More" sheet so the mark never drifts between surfaces.
 *
 * Uses the *switchable* `accent` ramp (default cobalt) so the mark keeps tracking
 * the accent-switcher, matching the prior shell. Coral is reserved for AI.
 */
export function Brand({
  showWordmark = true,
  onNavigate,
  className,
}: {
  showWordmark?: boolean
  onNavigate?: () => void
  className?: string
}) {
  return (
    <Link
      href="/dashboard"
      {...(onNavigate ? { onClick: onNavigate } : {})}
      aria-label="Ustoz Yordamchisi — Dashboard"
      className={cn(
        'flex min-w-0 items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className,
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-accent-700 font-serif text-lg leading-none font-semibold text-accent-foreground shadow-[0_8px_20px_-8px_hsl(var(--accent)/0.5)]">
        U
      </span>
      {showWordmark ? (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="truncate font-serif text-lg font-semibold tracking-tight">Ustoz</span>
          <span className="mt-0.5 text-[10px] font-bold tracking-[0.16em] text-muted-foreground">
            YORDAMCHISI
          </span>
        </span>
      ) : null}
    </Link>
  )
}
