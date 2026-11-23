import { describe, expect, it } from 'vitest'
import { mapLegacyPath } from '@/lib/routes/legacy'

function map(url: string): string | null {
  const u = new URL(url, 'https://x.test')
  return mapLegacyPath(u.pathname, u.searchParams)
}

// One case per row of plan Appendix A.1.
const rows: Array<[string, string]> = [
  ['/dashboard', '/app'],
  ['/dashboard?x=1', '/app?x=1'],
  ['/calendar', '/app/week'],
  ['/calendar?date=2026-01-05', '/app/week?date=2026-01-05'],
  ['/classrooms', '/app/classes'],
  ['/classrooms?archived=1', '/app/classes?archived=1'],
  ['/classrooms/c1', '/app/classes/c1'],
  ['/classrooms/c1/roster', '/app/classes/c1/students'],
  ['/classrooms/c1/attendance', '/app/classes/c1/journal?view=attendance'],
  [
    '/classrooms/c1/attendance?date=2026-01-05',
    '/app/classes/c1/journal?view=attendance&date=2026-01-05',
  ],
  ['/classrooms/c1/gradebook', '/app/classes/c1/journal?view=marks'],
  ['/classrooms/c1/syllabus', '/app/classes/c1/plan'],
  ['/classrooms/c1/assignments', '/app/classes/c1/plan'],
  ['/classrooms/c1/interventions', '/app/classes/c1/support'],
  ['/classrooms/c1/notes', '/app/classes/c1'],
  ['/classrooms/c1/notes?x=1', '/app/classes/c1'],
  ['/classrooms/c1/something-else', '/app/classes/c1'],
  ['/gradebook', '/app/classes'],
  ['/gradebook?classroomId=c1', '/app/classes/c1/journal?view=marks'],
  ['/interventions', '/app/classes'],
  ['/interventions?classroomId=c1', '/app/classes/c1/support'],
  ['/interventions/i1', '/app/classes'],
  ['/lessons', '/app/library?type=lesson'],
  ['/lessons?q=fractions', '/app/library?type=lesson&q=fractions'],
  ['/lessons/new', '/app/create?kind=lesson'],
  ['/lessons/new?classroomId=c1', '/app/create?kind=lesson&classroomId=c1'],
  ['/lessons/l1', '/app/library/lessons/l1'],
  ['/presentations', '/app/library?type=slides'],
  ['/presentations/new', '/app/create?kind=slides'],
  ['/presentations/p1', '/app/library/slides/p1'],
  ['/quizzes', '/app/library?type=quiz'],
  ['/quizzes/new', '/app/create?kind=quiz'],
  ['/quizzes/q1', '/app/library/quizzes/q1'],
  ['/resources', '/app/library?type=handout'],
  ['/resources/new', '/app/create?kind=handout'],
  ['/resources/r1', '/app/library/handouts/r1'],
  ['/library', '/app/library'],
  ['/library?fav=1', '/app/library?fav=1'],
  ['/live-class', '/app/live'],
  ['/live-class?lesson=l1', '/app/live?lesson=l1'],
  ['/live-class?recap=s1', '/app/live/s1'],
  ['/class-scribe/s1', '/app/live/s1'],
  ['/students/st1', '/app/students/st1'],
  ['/students/st1?classroomId=c1', '/app/students/st1?classroomId=c1'],
  ['/settings', '/app/settings/profile'],
  ['/settings/appearance', '/app/settings/preferences'],
  ['/settings/profile', '/app/settings/profile'],
  ['/settings/notifications', '/app/settings/notifications'],
  ['/settings/security', '/app/settings/security'],
  ['/settings/integrations', '/app/settings/integrations'],
  [
    '/settings/integrations/google-calendar',
    '/app/settings/integrations/google-calendar',
  ],
  [
    '/settings/integrations/google-calendar?status=connected',
    '/app/settings/integrations/google-calendar?status=connected',
  ],
  ['/dashboard/', '/app'],
]

const nulls = [
  '/app',
  '/app/',
  '/app/classes/c1',
  '/apple-touch-icon.png',
  '/',
  '/pricing',
  '/login',
  '/onboarding',
  '/admin/users',
  '/contact',
  '/dashboards',
  '/lessonsx',
]

describe('mapLegacyPath (Appendix A.1)', () => {
  it.each(rows)('%s → %s', (from, to) => {
    expect(map(from)).toBe(to)
  })

  it.each(nulls)('%s is not a legacy path', (from) => {
    expect(map(from)).toBeNull()
  })

  it('decodes and re-encodes ids', () => {
    expect(map('/classrooms/a%20b')).toBe('/app/classes/a%20b')
  })

  it('never redirects its own output (no loops)', () => {
    for (const [from] of rows) {
      const target = map(from)
      expect(target, from).not.toBeNull()
      expect(map(target as string), `${from} → ${target}`).toBeNull()
    }
  })
})
