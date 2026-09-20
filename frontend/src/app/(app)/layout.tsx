import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { auth } from '@/lib/auth'
import { fetchProfileServer } from '@/lib/server-profile'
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
  // First-run gate: a teacher who hasn't finished onboarding is sent there
  // before they reach the app. Skipping onboarding marks it complete, so this
  // check only fires once. Fails open — if the profile can't be loaded we let
  // them into the app rather than trapping them.
  if (session.accessToken) {
    const profile = await fetchProfileServer(session.accessToken)
    if (profile && !profile.onboardingCompletedAt) {
      redirect('/onboarding')
    }
  }
  const railMini = (await cookies()).get('app-rail')?.value === 'mini'
  return (
    <AppShell user={session.user} railMini={railMini}>
      {children}
    </AppShell>
  )
}
