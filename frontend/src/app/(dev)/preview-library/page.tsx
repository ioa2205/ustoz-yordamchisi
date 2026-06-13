import { notFound } from 'next/navigation'
import { PreviewLibraryClient } from './PreviewLibraryClient'

/**
 * DEV-ONLY Library harness (Phase 5). Mounts the real {@link LibraryContent}
 * with mock data so every state can be screenshotted without a backend / auth.
 * Lives in the `(dev)` route group, isn't linked anywhere, and 404s in
 * production. Visit `/preview-library`; append `?state=empty`, `?state=loading`,
 * `?state=error`, or `?state=noresults` to see the other states.
 */
export const metadata = { robots: { index: false, follow: false } }

export default async function PreviewLibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }
  const { state } = await searchParams
  return (
    <div className="min-h-screen bg-background">
      <PreviewLibraryClient state={state ?? 'loaded'} />
    </div>
  )
}
