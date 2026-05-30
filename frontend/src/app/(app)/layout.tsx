import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { auth } from '@/lib/auth'
import { AppShell } from '@/components/app-shell/AppShell'

export default async function AppLayout({
  children,
}: {
  children: ReactNode
}) {
  const session = await auth()
  if (!session || session.error === 'RefreshFailed') {
    redirect('/login')
  }
  return <AppShell user={session.user}>{children}</AppShell>
}
