import type { ReactNode } from 'react'
import { ClientMessages } from '@/components/i18n/ClientMessages'
import { LegacyFrame } from '@/components/desk-shell/legacy/LegacyFrame'

const LEGACY_MESSAGES = ['app', 'auth', 'common', 'content', 'nav', 'scribe'] as const

/** Groups the pages that still use the old look; the frame brings the old CSS along. */
export default function LegacyLayout({ children }: { children: ReactNode }) {
  return (
    <ClientMessages only={LEGACY_MESSAGES}>
      <LegacyFrame>{children}</LegacyFrame>
    </ClientMessages>
  )
}
