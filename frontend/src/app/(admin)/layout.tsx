import type { ReactNode } from 'react'
import { ClientMessages } from '@/components/i18n/ClientMessages'

/** The root layout sends only shared copy; this group still reads every namespace. */
export default function GroupLayout({ children }: { children: ReactNode }) {
  return <ClientMessages>{children}</ClientMessages>
}
