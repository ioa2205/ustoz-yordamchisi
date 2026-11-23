'use client'

import '@/styles/site.css'
import '@/styles/app.css'
import '@/styles/app-sections.css'
import '@/styles/legacy-compat.css'
import type { ReactNode } from 'react'
import { ConfirmProvider } from '@/components/ua/Dialog'

/**
 * Pages that aren't rebuilt yet keep the old look: this frame loads the old
 * stylesheets and the old `ConfirmProvider` inside the desk shell. P16 deletes
 * it with the pages that need it.
 */
export function LegacyFrame({ children }: { children: ReactNode }) {
  return (
    <ConfirmProvider>
      <div className="ua ua-legacy">
        <div className="ua-content ua-legacy-content">{children}</div>
      </div>
    </ConfirmProvider>
  )
}

/**
 * The same wrapper without `.ua-content`: hosts one old component inside a desk
 * page (the floating recorder, or a class tab that isn't rebuilt yet).
 */
export function LegacyIsland({ children }: { children: ReactNode }) {
  return (
    <ConfirmProvider>
      <div className="ua ua-legacy ua-island">{children}</div>
    </ConfirmProvider>
  )
}
