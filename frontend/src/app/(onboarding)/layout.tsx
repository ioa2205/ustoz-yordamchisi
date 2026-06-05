import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { auth } from '@/lib/auth'
import { fetchProfileServer } from '@/lib/server-profile'

/**
 * Onboarding runs outside the app shell (no sidebar) for a focused, full-screen
 * first-run experience. It is session-protected, and a teacher who has already
 * finished onboarding is bounced to the dashboard so the flow can never be
 * re-triggered by navigating here directly.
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
    redirect('/dashboard')
  }
  return children
}
