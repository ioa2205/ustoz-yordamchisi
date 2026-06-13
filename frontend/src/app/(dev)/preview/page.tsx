import { notFound } from 'next/navigation'
import { PreviewClient } from './PreviewClient'

/**
 * DEV-ONLY kitchen-sink for the Daylight design system (Phase 0).
 *
 * Renders every restyled @app/ui primitive in all states, a Liquid Glass
 * sample, and a motion demo — in BOTH light and dark on one page. It lives in
 * the `(dev)` route group (no auth gate, no AppShell) and 404s in production so
 * it never ships to users. Not linked from anywhere; visit /preview in dev.
 */
export const metadata = { robots: { index: false, follow: false } }

export default function PreviewPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }
  return <PreviewClient />
}
