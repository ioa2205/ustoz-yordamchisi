import type { ReactNode } from 'react'
import { LegacyFrame } from '@/components/desk-shell/legacy/LegacyFrame'

/** Groups the pages that still use the old look; the frame brings the old CSS along. */
export default function LegacyLayout({ children }: { children: ReactNode }) {
  return <LegacyFrame>{children}</LegacyFrame>
}
