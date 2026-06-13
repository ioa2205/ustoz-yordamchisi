import { notFound } from 'next/navigation'
import { PreviewLiveClassClient } from './PreviewLiveClassClient'

/**
 * DEV-ONLY ClassScribe / Live Class harness (Phase 8). Renders the real
 * live-class page with the scribe store seeded into a lifecycle phase so the
 * Daylight redesign can be screenshotted without a backend / auth / mic. 404s
 * in production. Visit `/preview-live-class?phase=ready|recording|processing|
 * complete|consent`.
 */
export const metadata = { robots: { index: false, follow: false } }

export default async function PreviewLiveClassPage({
  searchParams,
}: {
  searchParams: Promise<{ phase?: string }>
}) {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }
  const { phase } = await searchParams
  return <PreviewLiveClassClient phase={phase ?? 'ready'} />
}
