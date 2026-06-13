import { notFound } from 'next/navigation'
import { PreviewAdminClient } from './PreviewAdminClient'

/**
 * DEV-ONLY Admin Console harness (Phase 10). Mounts the real AdminShell + a
 * chosen page against an isolated, fully-seeded React Query client (no backend,
 * auth, or socket) so the Daylight operator-console redesign — cool indigo
 * scope, glass chrome, hairline tables, mobile bottom nav — can be
 * screenshotted. 404s in production. Visit
 * `/preview-admin?view=overview|users|audit|permissions|flags`.
 */
export const metadata = { robots: { index: false, follow: false } }

export default async function PreviewAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>
}) {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }
  const { view } = await searchParams
  return <PreviewAdminClient view={view ?? 'overview'} />
}
