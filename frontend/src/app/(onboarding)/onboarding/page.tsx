import { auth } from '@/lib/auth'
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard'

export default async function OnboardingPage() {
  const session = await auth()
  const fullName = session?.user.fullName ?? session?.user.name ?? ''
  const firstName = fullName.trim().split(/\s+/)[0] ?? ''
  return <OnboardingWizard firstName={firstName} />
}
