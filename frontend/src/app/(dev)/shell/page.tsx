import { notFound } from 'next/navigation'
import { ShellPreviewClient } from './ShellPreviewClient'

/**
 * DEV-ONLY app-shell harness (Phase 1). Mounts the real AppShell with a mock
 * user so the glass chrome can be screenshotted without a backend / auth. Lives
 * in the `(dev)` route group and 404s in production. Visit /shell in dev.
 */
export const metadata = { robots: { index: false, follow: false } }

export default function ShellPreviewPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }
  return <ShellPreviewClient />
}
