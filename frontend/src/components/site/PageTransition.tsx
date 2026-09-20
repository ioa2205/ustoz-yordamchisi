'use client'

import type { ReactNode } from 'react'
import { usePathname } from 'next/navigation'

/**
 * A short fade-and-lift on route change.
 *
 * Keying on the pathname re-mounts the tree, which restarts the CSS animation —
 * cheap, and no animation library on the critical path. The public pages hold
 * no cross-route state, so a re-mount costs nothing. Reduced motion collapses
 * the animation to ~0ms in site.css, leaving an instant swap.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  return (
    <div key={pathname} className="uy-page">
      {children}
    </div>
  )
}
