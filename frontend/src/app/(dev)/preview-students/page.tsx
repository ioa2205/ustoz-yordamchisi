import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { PreviewStudentsClient } from './PreviewStudentsClient'

/**
 * DEV-ONLY Phase-7 harness. Mounts the real Student profile dossier, the
 * cross-classroom Gradebook, and the cross-classroom Interventions board, all
 * fed by a seeded React Query cache so the Daylight redesign can be
 * screenshotted without a backend / auth. 404s in production. Visit
 * `/preview-students`; append `?view=profile|gradebook|interventions`.
 */
export const metadata = { robots: { index: false, follow: false } }

export default async function PreviewStudentsPage({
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
        <PreviewStudentsClient view={view ?? 'profile'} />
      </Suspense>
    </div>
  )
}
