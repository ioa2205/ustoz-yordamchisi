import '@/styles/landing.css'
import '@/styles/account.css'
import { notFound } from 'next/navigation'
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard'

/**
 * DEV-ONLY onboarding harness (Phase 2). Mounts the real {@link OnboardingWizard}
 * with a mock teacher name so the warm first-run flow can be screenshotted
 * without a backend / auth — the profile PATCH + complete-onboarding mutations
 * only fire on the final "Generate" / "Go to dashboard" actions, which we don't
 * click here. Lives in the `(dev)` route group, is not linked anywhere, and 404s
 * in production. Visit /wizard-preview in dev (the path deliberately avoids the
 * `/onboarding` prefix, which the edge middleware treats as auth-protected). The
 * real, auth-gated flow stays at /onboarding.
 */
export const metadata = { robots: { index: false, follow: false } }

export default function OnboardingPreviewPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }
  // `.lp` and both stylesheets are what `(onboarding)/layout.tsx` provides in
  // the real flow; the harness has to bring them itself.
  return (
    <div className="lp">
      <OnboardingWizard firstName="Dilnoza" />
    </div>
  )
}
