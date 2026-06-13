import { notFound } from 'next/navigation'
import { PreviewClassroomClient } from './PreviewClassroomClient'

/**
 * DEV-ONLY Classroom Workspace harness (Phase 6). Mounts the real classroom hub
 * (header quick-stats + accent-underline tabs) wrapping the real Overview,
 * Gradebook and Attendance surfaces, fed by a seeded React Query cache so the
 * Daylight redesign can be screenshotted without a backend / auth. 404s in
 * production. Visit `/preview-classroom`; append `?tab=gradebook|overview|attendance`.
 */
export const metadata = { robots: { index: false, follow: false } }

export default async function PreviewClassroomPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }
  const { tab } = await searchParams
  return (
    <div className="min-h-screen bg-background">
      <PreviewClassroomClient tab={tab ?? 'gradebook'} />
    </div>
  )
}
