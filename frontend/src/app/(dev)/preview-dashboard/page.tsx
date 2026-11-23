import { notFound } from 'next/navigation'
import { getLocale } from 'next-intl/server'
import { DeskShell } from '@/components/desk-shell/DeskShell'
import { LegacyFrame } from '@/components/desk-shell/legacy/LegacyFrame'
import {
  DashboardContent,
  type DashboardContentProps,
} from '@/components/dashboard/DashboardContent'
import type { WidgetStatus } from '@/components/dashboard/model'
import { formatLongDate } from '@/lib/dates'
import { PreviewSeed } from './PreviewSeed'

/**
 * DEV-ONLY harness for Today. Mounts the real shell around the real
 * {@link DashboardContent} with fixtures, so every state can be seen and
 * screenshotted without a backend or a session. 404s in production and isn't
 * linked anywhere; the path avoids `/dashboard`, which the middleware guards.
 *
 *   /preview-dashboard                 concept 18: 08:25, next lesson in 35 min
 *   /preview-dashboard?at=09:20        a lesson under way
 *   /preview-dashboard?at=18:30        the day is done
 *   /preview-dashboard?state=empty     no calendar, no classes
 *   /preview-dashboard?state=clear     classes, but nobody flagged
 *   /preview-dashboard?state=loading   skeletons
 *   /preview-dashboard?state=error     every block failed
 *
 * The top bar's search and bell read a seeded cache (PreviewSeed): four
 * classes and four notifications, or none with `?state=empty`.
 */
export const metadata = { robots: { index: false, follow: false } }

type Scenario = 'loaded' | 'empty' | 'clear' | 'loading' | 'error'

export default async function DashboardPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; at?: string }>
}) {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }

  const { state, at } = await searchParams
  const scenario: Scenario =
    state === 'empty' || state === 'clear' || state === 'loading' || state === 'error'
      ? state
      : 'loaded'
  const locale = await getLocale()

  const [hh = 8, mm = 25] = (at ?? '08:25').split(':').map((part) => Number(part) || 0)
  const today = new Date()
  const clock = (h: number, m: number) => {
    const d = new Date(today)
    d.setHours(h, m, 0, 0)
    return d
  }
  const now = clock(hh, mm)
  const iso = (h: number, m: number) => clock(h, m).toISOString()

  const classrooms = [
    { id: 'c1', name: '9-A', subject: 'Algebra' },
    { id: 'c2', name: '10-A', subject: 'Matematika' },
    { id: 'c3', name: '8-C', subject: 'Geometriya' },
    { id: 'c4', name: '7-B', subject: 'Matematika' },
  ]
  const lesson = (id: string, classroomId: string, title: string, from: [number, number], room: string) => ({
    id,
    title,
    startsAt: iso(...from),
    endsAt: iso(from[0], from[1] + 45),
    allDay: false,
    location: room,
    type: 'LESSON',
    classroomId,
  })
  const events = [
    lesson('e1', 'c4', '7-B — Kasrlarni taqqoslash', [7, 30], '112-xona'),
    lesson('e2', 'c1', '9-A — Kvadrat tenglamalar', [9, 0], '204-xona'),
    lesson('e3', 'c3', '8-C — Uchburchaklar xossalari', [11, 0], '118-xona'),
    lesson('e4', 'c2', '10-A — Funksiya va grafiklar', [13, 0], '204-xona'),
  ]
  const students = [
    {
      studentId: 's1',
      name: 'Sardor Abrorov',
      classroomId: 'c1',
      classroomName: '9-A',
      level: 'CRITICAL' as const,
      composite: 74,
      reason: { kind: 'missing' as const, count: 2 },
      average: 42,
    },
    {
      studentId: 's2',
      name: 'Dilnoza Nurmatova',
      classroomId: 'c1',
      classroomName: '9-A',
      level: 'HIGH' as const,
      composite: 61,
      reason: { kind: 'attendance' as const, rate: 78 },
      average: 56,
    },
    {
      studentId: 's3',
      name: 'Azizbek Karimov',
      classroomId: 'c2',
      classroomName: '10-A',
      level: 'HIGH' as const,
      composite: 55,
      reason: { kind: 'grades' as const },
      average: 60,
    },
  ]

  const status: WidgetStatus =
    scenario === 'loading' ? 'loading' : scenario === 'error' ? 'error' : 'ready'

  const props: DashboardContentProps = {
    firstName: 'Madina',
    hour: hh,
    dateLabel: formatLongDate(now, locale),
    nowMs: now.getTime(),
    schedule: { status, events: scenario === 'loaded' || scenario === 'clear' ? events : [] },
    classrooms: scenario === 'empty' ? [] : classrooms,
    attention: {
      status,
      students: scenario === 'loaded' ? students : [],
      hasClassrooms: scenario !== 'empty',
    },
  }

  return (
    <PreviewSeed empty={scenario === 'empty'}>
      <DeskShell user={{ fullName: 'Madina Rahimova', email: 'madina@maktab.uz', image: null }}>
        <LegacyFrame>
          <DashboardContent {...props} />
        </LegacyFrame>
      </DeskShell>
    </PreviewSeed>
  )
}
