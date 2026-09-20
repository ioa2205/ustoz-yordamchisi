import type { ReactNode } from 'react'

/**
 * The scroll box around a `.ua-table`. On a phone a wide table scrolls
 * sideways; the box is focusable and named so a keyboard can scroll it too.
 */
export function TableWrap({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ua-table-wrap" role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  )
}
