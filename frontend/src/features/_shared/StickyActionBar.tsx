'use client'

import type { ReactNode } from 'react'
import { cn } from '@app/ui'

interface StickyActionBarProps {
  children: ReactNode
  className?: string
}

/**
 * Mobile-only sticky action bar (plan.md §2.7, Phase 4). On phones the creation
 * wizards and content editors push their primary actions into a glass bar
 * anchored to the bottom of the viewport — always within thumb reach, honoring
 * the iOS home-indicator safe area. Hidden at `lg` and up, where actions live in
 * the page header instead.
 *
 * Renders an in-flow spacer first so the fixed bar never covers the last row of
 * content. Uses `.glass-chrome` (one glass layer, specular top edge) with its
 * own hairline; children typically include one coral primary action with
 * `className="flex-1"` and a compact overflow menu.
 */
export function StickyActionBar({ children, className }: StickyActionBarProps) {
  return (
    <>
      <div aria-hidden="true" className="h-20 lg:hidden" />
      <div
        className={cn(
          'glass-chrome fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-border px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden',
          className,
        )}
      >
        {children}
      </div>
    </>
  )
}
