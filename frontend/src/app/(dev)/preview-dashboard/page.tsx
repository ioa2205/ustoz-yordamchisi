import { notFound } from 'next/navigation'
import { getLocale } from 'next-intl/server'
import {
  DashboardContent,
  type DashboardContentProps,
  type WidgetData,
} from '@/components/dashboard/DashboardContent'

/**
 * DEV-ONLY dashboard harness (Phase 3). Mounts the real {@link DashboardContent}
 * with mock data so every widget state can be screenshotted without a backend /
 * auth. Lives in the `(dev)` route group, isn't linked anywhere, and 404s in
 * production. Visit `/preview-dashboard` in dev; append `?state=empty`,
 * `?state=loading`, or `?state=error` to see the other states. The path
 * deliberately avoids the `/dashboard` prefix, which the edge middleware
 * treats as auth-protected. The real, auth-gated dashboard stays at `/dashboard`.
 */
export const metadata = { robots: { index: false, follow: false } }

type Scenario = 'loaded' | 'empty' | 'loading' | 'error'

export default async function DashboardPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }

  const { state } = await searchParams
  const scenario: Scenario =
    state === 'empty' || state === 'loading' || state === 'error' ? state : 'loaded'
  const locale = await getLocale()

  const now = new Date()
  const at = (mins: number) => new Date(now.getTime() + mins * 60_000).toISOString()
  const dateLabel = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now)

  const props: DashboardContentProps = {
    fullName: 'Dilnoza',
    hour: now.getHours(),
    dateLabel,
    nowMs: now.getTime(),
    schedule: scenarioData(scenario, [
      { id: 'e1', title: 'Algebra · Grade 9-A', startsAt: at(35), endsAt: at(80), location: 'Room 204', type: 'LESSON', classroomId: 'c1' },
      { id: 'e2', title: 'Department meeting', startsAt: at(150), endsAt: at(195), location: 'Staff room', type: 'MEETING', classroomId: null },
      { id: 'e3', title: 'Geometry · Grade 10-B', startsAt: at(240), endsAt: at(285), location: 'Room 118', type: 'LESSON', classroomId: 'c2' },
      { id: 'e4', title: 'Office hours', startsAt: at(330), endsAt: at(390), location: null, type: 'PERSONAL', classroomId: null },
    ]),
    classrooms: scenarioData(
      scenario,
      [
        { id: 'c1', name: 'Grade 9-A · Algebra', subject: 'Mathematics', studentCount: 28 },
        { id: 'c2', name: 'Grade 10-B · Geometry', subject: 'Mathematics', studentCount: 24 },
        { id: 'c3', name: 'Grade 8-C · Pre-Algebra', subject: 'Mathematics', studentCount: 31 },
      ],
      true,
    ),
    library: scenarioData(
      scenario,
      [
        { id: 'l1', title: 'Quadratic equations — guided practice', type: 'LESSON_PLAN', subject: 'Mathematics', gradeLevel: 'Grade 9' },
        { id: 'l2', title: 'Triangle congruence worksheet', type: 'RESOURCE', subject: 'Mathematics', gradeLevel: 'Grade 10' },
        { id: 'l3', title: 'Intro to functions', type: 'PRESENTATION', subject: 'Mathematics', gradeLevel: 'Grade 9' },
        { id: 'l4', title: 'Unit 3 review quiz', type: 'QUIZ', subject: 'Mathematics', gradeLevel: 'Grade 9' },
      ],
      true,
    ),
  }

  return (
    <div className="min-h-screen bg-background">
      <DashboardContent {...props} />
    </div>
  )
}

function scenarioData<T>(scenario: Scenario, items: T[], hasMore = false): WidgetData<T> {
  if (scenario === 'loading') return { status: 'loading', items: [] }
  if (scenario === 'error') return { status: 'error', items: [] }
  if (scenario === 'empty') return { status: 'ready', items: [], hasMore: false }
  return { status: 'ready', items, hasMore }
}
