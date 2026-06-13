import { notFound } from 'next/navigation'
import { PreviewCalendarClient } from './PreviewCalendarClient'

/**
 * DEV-ONLY Calendar harness (Phase 5). Mounts the real calendar views
 * (Agenda / Month / Week) with mock events plus the Daylight toolbar chrome,
 * category legend and a synced Google-status chip — so the redesign can be
 * screenshotted without a backend / auth. 404s in production. Visit
 * `/preview-calendar`; append `?view=agenda|month|week` to pick the view and
 * `?state=empty` for the agenda empty state.
 */
export const metadata = { robots: { index: false, follow: false } }

export default async function PreviewCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }
  const { view, state } = await searchParams
  return (
    <div className="min-h-screen bg-background">
      <PreviewCalendarClient view={view ?? 'agenda'} empty={state === 'empty'} />
    </div>
  )
}
