import type {
  Assignment,
  AttendanceStatus,
  CalendarEventItem,
  Grade,
  GradeCategory,
  Student,
} from '@app/types'
import {
  DEFAULT_THRESHOLDS,
  gradeKey,
  type HeatmapThresholds,
} from '@/features/grades/gradebook-compute'

export const ATTENDANCE_KEYS = {
  '1': 'PRESENT',
  '2': 'LATE',
  '3': 'ABSENT',
  '4': 'EXCUSED',
} as const

export type AttendanceHotkey = keyof typeof ATTENDANCE_KEYS

export function attendanceStatusForKey(key: string): AttendanceStatus | null {
  if (key in ATTENDANCE_KEYS) {
    return ATTENDANCE_KEYS[key as AttendanceHotkey]
  }
  return null
}

/**
 * Parse a marks cell input against an assignment's `maxScore`:
 * - empty / whitespace -> `null` (clear score)
 * - non-finite, negative, or > maxScore -> `'invalid'`
 * - valid number -> `Math.round(n)` (backend grades store non-negative integers)
 */
export function parseScore(input: string, maxScore: number): number | null | 'invalid' {
  const trimmed = input.trim()
  if (trimmed === '') return null
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return 'invalid'
  if (n < 0 || n > maxScore) return 'invalid'
  return Math.round(n)
}

export type GridMoveKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Enter'

/** Move active cell coordinates within a `rows × cols` grid (`Enter` steps down), clamped at edges. */
export function moveCell(
  at: { row: number; col: number },
  key: GridMoveKey,
  size: { rows: number; cols: number },
): { row: number; col: number } {
  if (size.rows <= 0 || size.cols <= 0) return { row: 0, col: 0 }
  let dr = 0
  let dc = 0
  if (key === 'ArrowUp') dr = -1
  else if (key === 'ArrowDown' || key === 'Enter') dr = 1
  else if (key === 'ArrowLeft') dc = -1
  else if (key === 'ArrowRight') dc = 1

  const baseRow = Math.max(0, Math.min(size.rows - 1, at.row))
  const baseCol = Math.max(0, Math.min(size.cols - 1, at.col))
  return {
    row: Math.max(0, Math.min(size.rows - 1, baseRow + dr)),
    col: Math.max(0, Math.min(size.cols - 1, baseCol + dc)),
  }
}

const ISO_DAY_RE = /^\d{4}-\d{2}-\d{2}$/

export function isIsoDay(value: string | undefined): value is string {
  if (!value || !ISO_DAY_RE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number) as [number, number, number]
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

export function isoDayFromDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function dateFromIsoDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}

export function shiftIsoDay(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  return isoDayFromDate(new Date(y, m - 1, d + delta))
}

export interface AttendanceCounts {
  PRESENT: number
  LATE: number
  ABSENT: number
  EXCUSED: number
  marked: number
  total: number
}

export function countAttendance(
  entries: ReadonlyArray<{ status: AttendanceStatus | null }>,
): AttendanceCounts {
  const counts: AttendanceCounts = {
    PRESENT: 0,
    LATE: 0,
    ABSENT: 0,
    EXCUSED: 0,
    marked: 0,
    total: entries.length,
  }
  for (const entry of entries) {
    if (entry.status) {
      counts[entry.status] += 1
      counts.marked += 1
    }
  }
  return counts
}

export interface LessonDatePick {
  date: string
  time: string
}

/**
 * Extract distinct `LESSON` dates for `classroomId`, returning at most `max`
 * picks closest to `anchorDate`, ordered chronologically.
 */
export function lessonDatePicks(
  events: ReadonlyArray<CalendarEventItem>,
  classroomId: string,
  anchorDate: string,
  max = 6,
): LessonDatePick[] {
  if (max <= 0) return []
  const sorted = [...events]
    .filter((event) => event.type === 'LESSON' && event.classroomId === classroomId)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))

  const byDate = new Map<string, { date: string; time: string; ms: number }>()
  const pad = (n: number) => String(n).padStart(2, '0')

  for (const event of sorted) {
    const startMs = Date.parse(event.startsAt)
    if (!Number.isFinite(startMs)) continue
    const start = new Date(startMs)
    const date = isoDayFromDate(start)
    if (byDate.has(date)) continue
    const time = event.allDay ? '' : `${pad(start.getHours())}:${pad(start.getMinutes())}`
    byDate.set(date, { date, time, ms: dateFromIsoDay(date).getTime() })
  }

  const all = [...byDate.values()]
  if (all.length <= max) {
    return all.map(({ date, time }) => ({ date, time }))
  }

  const anchorMs = isIsoDay(anchorDate) ? dateFromIsoDay(anchorDate).getTime() : Date.now()
  return [...all]
    .sort((a, b) => {
      const da = Math.abs(a.ms - anchorMs)
      const db = Math.abs(b.ms - anchorMs)
      if (da !== db) return da - db
      const aUpcoming = a.ms >= anchorMs ? 0 : 1
      const bUpcoming = b.ms >= anchorMs ? 0 : 1
      if (aUpcoming !== bUpcoming) return aUpcoming - bUpcoming
      return a.ms - b.ms
    })
    .slice(0, max)
    .sort((a, b) => a.ms - b.ms)
    .map(({ date, time }) => ({ date, time }))
}

export interface ColumnAverage {
  avgScore: number
  avgPct: number
  count: number
}

export function columnAverage(
  assignmentId: string,
  maxScore: number,
  students: ReadonlyArray<Student>,
  gradeMap: Map<string, Grade>,
): ColumnAverage | null {
  if (!maxScore || maxScore <= 0) return null
  let sum = 0
  let count = 0
  for (const student of students) {
    const grade = gradeMap.get(gradeKey(assignmentId, student.id))
    if (!grade || grade.score === null || grade.score === undefined) continue
    sum += grade.score
    count += 1
  }
  if (count === 0) return null
  const rawAvg = sum / count
  return {
    avgScore: Math.round(rawAvg * 10) / 10,
    avgPct: Math.round((rawAvg / maxScore) * 100),
    count,
  }
}

export interface CategoryGroup {
  id: string
  name: string
  span: number
}

export function groupVisibleAssignments(
  assignments: ReadonlyArray<Assignment>,
  hidden: ReadonlySet<string>,
  categories: ReadonlyArray<GradeCategory>,
  uncategorizedLabel: string,
): {
  visible: Assignment[]
  hasCategoryRow: boolean
  groups: CategoryGroup[]
} {
  const filtered = assignments.filter((a) => !hidden.has(a.id))
  let visible = filtered
  if (categories.length > 0) {
    const order = new Map(categories.map((c, i) => [c.id, i]))
    const uncat = Number.MAX_SAFE_INTEGER
    visible = filtered
      .map((a, i) => ({ a, i }))
      .sort((x, y) => {
        const cx = x.a.categoryId != null ? (order.get(x.a.categoryId) ?? uncat - 1) : uncat
        const cy = y.a.categoryId != null ? (order.get(y.a.categoryId) ?? uncat - 1) : uncat
        return cx - cy || x.i - y.i
      })
      .map(({ a }) => a)
  }

  const hasCategoryRow = visible.some((a) => Boolean(a.categoryId))
  const byId = new Map(categories.map((c) => [c.id, c.name]))
  const groups: CategoryGroup[] = []
  for (const a of visible) {
    const id = a.categoryId ?? '__none__'
    const name = a.categoryId ? (byId.get(a.categoryId) ?? uncategorizedLabel) : uncategorizedLabel
    const last = groups[groups.length - 1]
    if (last && last.id === id) last.span += 1
    else groups.push({ id, name, span: 1 })
  }
  return { visible, hasCategoryRow, groups }
}

export function sortStudentsByAssignment(
  students: ReadonlyArray<Student>,
  sort: { assignmentId: string; dir: 'asc' | 'desc' } | null,
  gradeMap: Map<string, Grade>,
): Student[] {
  if (!sort) return [...students]
  return [...students].sort((a, b) => {
    const ga = gradeMap.get(gradeKey(sort.assignmentId, a.id))?.score ?? -1
    const gb = gradeMap.get(gradeKey(sort.assignmentId, b.id))?.score ?? -1
    return sort.dir === 'desc' ? gb - ga : ga - gb
  })
}

const HEAT_STORAGE_KEY = 'gradebook-heat-thresholds'

export function loadHeatThresholds(): HeatmapThresholds {
  if (typeof window === 'undefined') return DEFAULT_THRESHOLDS
  try {
    const raw = window.localStorage.getItem(HEAT_STORAGE_KEY)
    if (!raw) return DEFAULT_THRESHOLDS
    const parsed = JSON.parse(raw) as Partial<HeatmapThresholds>
    return {
      low: typeof parsed.low === 'number' && Number.isFinite(parsed.low) ? parsed.low : DEFAULT_THRESHOLDS.low,
      mid: typeof parsed.mid === 'number' && Number.isFinite(parsed.mid) ? parsed.mid : DEFAULT_THRESHOLDS.mid,
    }
  } catch {
    return DEFAULT_THRESHOLDS
  }
}

export function saveHeatThresholds(next: HeatmapThresholds): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(HEAT_STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* ignore storage errors */
  }
}
