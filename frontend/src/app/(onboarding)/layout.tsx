import '@/styles/landing.css'
import '@/styles/account.css'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { ClientMessages } from '@/components/i18n/ClientMessages'
import { auth } from '@/lib/auth'
import { fetchProfileServer } from '@/lib/server-profile'
import { routes } from '@/lib/routes'

/**
 * Onboarding runs outside the app shell (no sidebar) for a focused, full-screen
 * first-run experience, and in the landing's "Yorug‘" language like the rest
 * of the account flow — it is the last step of arriving, not the first screen
 * of the product. It is session-
 * protected, and a teacher who has already finished onboarding is bounced to
 * the dashboard so the flow can never be re-triggered by navigating here
 * directly.
 */
export default async function OnboardingLayout({
  children,
}: {
  children: ReactNode
}) {
  const session = await auth()
  if (!session || session.error === 'RefreshFailed') {
    redirect('/login')
  }
  const profile = session.accessToken
    ? await fetchProfileServer(session.accessToken)
    : null
  if (profile?.onboardingCompletedAt) {
    redirect(routes.today())
  }
  return (
    <ClientMessages>
      <div className="lp">{children}</div>
    </ClientMessages>
  )
}
