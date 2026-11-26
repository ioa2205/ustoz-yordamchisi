import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { auth } from '@/lib/auth'
import { fetchProfileServer } from '@/lib/server-profile'
import { DeskShell } from '@/components/desk-shell/DeskShell'
import { ClientMessages, SHELL_CLIENT_MESSAGES } from '@/components/i18n/ClientMessages'
import { routes } from '@/lib/routes'

export default async function AppLayout({
  children,
}: {
  children: ReactNode
}) {
  const session = await auth()
  if (!session || session.error === 'RefreshFailed') {
    const target = (await headers()).get('x-pathname') ?? routes.today()
    redirect('/login?next=' + encodeURIComponent(target))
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
  return (
    <ClientMessages only={SHELL_CLIENT_MESSAGES}>
      <DeskShell user={session.user}>
        {children}
      </DeskShell>
    </ClientMessages>
  )
}
