import type { ReactNode } from 'react'

/** Groups the pages that still use the old look. P5 wraps this group in the desk's LegacyFrame. */
export default function LegacyLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
