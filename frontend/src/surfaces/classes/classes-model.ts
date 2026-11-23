import type { Assignment, AttendanceRoster, Classroom, Grade } from '@app/types'
import type { DayAttendance } from '@/features/attendance/hooks'
import { routes } from '@/lib/routes'
import { localDateKey } from '@/surfaces/today/today-model'

export interface TrendPoint {
  assignmentId: string
  title: string
  date: string | null
  avgPct: number
  gradedCount: number
}

/**
 * Keeps the active class tab (`students`, `journal`, `plan`, `support`) when
 * switching classes from the header switcher. Falls back to the class overview.
 */
export function switchClassHref(pathname: string, targetClassId: string): string {
  const match = /^\/app\/classes\/[^/]+(?:\/([^/?#]+))?/.exec(pathname)
  const tab = match?.[1]
  switch (tab) {
    case 'students':
      return routes.classStudents(targetClassId)
    case 'journal':
      return routes.classJournal(targetClassId)
    case 'plan':
      return routes.classPlan(targetClassId)
    case 'support':
      return routes.classSupport(targetClassId)
    default:
      return routes.class(targetClassId)
  }
}

/**
 * Chronological per-assignment average percentages (`0..100`) for assignments
 * with a positive `maxScore` and at least one numeric grade.
 */
export function gradebookTrend(
  assignments: readonly Assignment[],
  grades: readonly Grade[],
): TrendPoint[] {
  const scoresByAssignment = new Map<string, number[]>()
  for (const grade of grades) {
    if (grade.score === null || grade.score === undefined) continue
    const list = scoresByAssignment.get(grade.assignmentId) ?? []
    list.push(grade.score)
    scoresByAssignment.set(grade.assignmentId, list)
  }

  const sorted = [...assignments].sort((a, b) => {
    const da = Date.parse(a.assignedAt ?? a.dueAt ?? a.createdAt) || 0
    const db = Date.parse(b.assignedAt ?? b.dueAt ?? b.createdAt) || 0
    return da - db
  })

  const points: TrendPoint[] = []
  for (const assignment of sorted) {
    if (!assignment.maxScore || assignment.maxScore <= 0) continue
    const list = scoresByAssignment.get(assignment.id)
    if (!list || list.length === 0) continue
    const sum = list.reduce((acc, score) => acc + (score / assignment.maxScore) * 100, 0)
    points.push({
      assignmentId: assignment.id,
      title: assignment.title,
      date: assignment.assignedAt ?? assignment.dueAt ?? assignment.createdAt ?? null,
      avgPct: Math.round(sum / list.length),
      gradedCount: list.length,
    })
  }
  return points
}

/**
 * Weighted attendance rate (`0..100`) across the last 14 local calendar days
 * ending on `now` inclusive, or `null` when no attendance was recorded.
 */
export function attendanceRateLast14Days(
  days: Record<string, DayAttendance>,
  now: Date,
): number | null {
  let present = 0
  let total = 0
  for (let offset = 0; offset < 14; offset += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)
    const entry = days[localDateKey(day)]
    if (!entry || entry.total <= 0) continue
    present += entry.present
    total += entry.total
  }
  if (total === 0) return null
  return Math.round((present / total) * 100)
}

/**
 * Summarizes today's attendance roster (`PRESENT` + `LATE` over recorded rows).
 * Returns `null` when the roster is unavailable or nobody is marked yet.
 */
export function todayAttendanceSummary(
  roster: AttendanceRoster | undefined,
): { present: number; total: number } | null {
  if (!roster) return null
  const recorded = roster.roster.filter((entry) => entry.status !== null)
  if (recorded.length === 0) return null
  const present = recorded.filter(
    (entry) => entry.status === 'PRESENT' || entry.status === 'LATE',
  ).length
  return { present, total: recorded.length }
}

/** Returns `subject` only when it isn't already repeated inside the class name. */
export function classSubtitle(classroom: Pick<Classroom, 'name' | 'subject'>): string | null {
  const subject = classroom.subject?.trim()
  if (!subject) return null
  if (classroom.name.toLowerCase().includes(subject.toLowerCase())) return null
  return subject
}
