import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { PreviewSettingsClient } from './PreviewSettingsClient'

/**
 * DEV-ONLY Settings harness (Phase 9). Mounts the real settings shell (masthead
 * + section rail) and each redesigned sub-page — profile, appearance,
 * notifications, security, integrations, and the Google Calendar detail — fed by
 * a seeded React Query cache so the Daylight redesign can be screenshotted
 * without a backend / auth. 404s in production. Visit `/preview-settings`;
 * append `?view=profile|appearance|notifications|security|integrations|google-calendar`.
 */
export const metadata = { robots: { index: false, follow: false } }

export default async function PreviewSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>
}) {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }
  const { view } = await searchParams
  return (
    <div className="min-h-screen bg-background">
      <Suspense>
        <PreviewSettingsClient view={view ?? 'profile'} />
      </Suspense>
    </div>
  )
}
