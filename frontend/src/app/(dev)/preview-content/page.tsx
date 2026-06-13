import { notFound } from 'next/navigation'
import { PreviewContentClient } from './PreviewContentClient'

/**
 * DEV-ONLY Phase 4 (AI Copilot & Content Creation) harness. Mounts the real
 * generation canvas, creation wizard, and content editor with mock data so the
 * AI-creation surfaces can be screenshotted without a backend / auth / live job.
 * Lives in the `(dev)` route group, isn't linked anywhere, and 404s in
 * production. Visit `/preview-content` in dev; append
 * `?surface=canvas|wizard|editor` and `?kind=lesson|presentation`. The path
 * avoids the auth-protected `/lessons` prefixes used by the real surfaces.
 */
export const metadata = { robots: { index: false, follow: false } }

export default async function PreviewContentPage({
  searchParams,
}: {
  searchParams: Promise<{ surface?: string; kind?: string }>
}) {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }
  const { surface, kind } = await searchParams
  const resolvedSurface =
    surface === 'wizard' || surface === 'editor' ? surface : 'canvas'
  const resolvedKind = kind === 'presentation' ? 'presentation' : 'lesson'
  return <PreviewContentClient surface={resolvedSurface} kind={resolvedKind} />
}
