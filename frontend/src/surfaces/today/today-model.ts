import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { AttentionStudent, DashboardClassroom } from '@/components/dashboard/model'
import { routes, type DocKind } from '@/lib/routes'

export type PrepState = 'ready' | 'draft' | 'none' | 'not-lesson'
export type PartOfDay = 'morning' | 'afternoon' | 'evening'
export type AgendaRowState = 'past' | 'now' | 'next' | 'upcoming'

export interface AgendaRow {
  event: CalendarEventItem
  state: AgendaRowState
  prep: PrepState
  progress: number | null
  startsInMinutes: number | null
}

export interface DayAgendaResult {
  rows: AgendaRow[]
  current: AgendaRow | null
  next: AgendaRow | null
  left: number
  unprepared: number
  totalLessons: number
}

export interface WeekDay {
  date: string
  dayOfWeek: number
  lessonCount: number
  preps: PrepState[]
}

export interface AttentionGroup {
  id: string
  classroomId: string
  classroomName: string | null
  students: AttentionStudent[]
  primaryReason: AttentionStudent['reason']
  href: string
}

export interface TodayDraft {
  id: string
  kind: DocKind
  libraryType: 'LESSON_PLAN' | 'RESOURCE' | 'PRESENTATION' | 'QUIZ'
  title: string
  meta: string | null
  updatedAt: string | null
  isFavorite: boolean
  href: string
}

/**
 * Prep status for a calendar entry:
 * - `not-lesson`: type !== 'LESSON'
 * - `none`: no linked lesson plan
 * - `draft`: linked lesson plan has `reviewedAt === null` (assistant draft)
 * - `ready`: linked lesson plan has been reviewed
 */
export function prepState(event: CalendarEventItem): PrepState {
  if (event.type !== 'LESSON') return 'not-lesson'
  if (!event.lessonPlan) return 'none'
  return event.lessonPlan.reviewedAt === null ? 'draft' : 'ready'
}

/** Greeting period from local wall-clock hour (< 12 morning, < 17 afternoon, else evening). */
export function partOfDay(now: Date): PartOfDay {
  const hour = now.getHours()
  if (hour < 12) return 'morning'
  if (hour < 17) return 'afternoon'
  return 'evening'
}

/**
 * The browser writes its IANA time zone here so the server can render the
 * greeting in the teacher's own zone (and the page paints it before hydration).
 */
export const TZ_COOKIE = 'yd-tz'

/**
 * `date` re-expressed as a Date whose local fields are the wall clock in
 * `timeZone`, so `partOfDay` and the date formatters read the teacher's day on
 * any server. `null` for an unknown zone.
 */
export function wallClock(date: Date, timeZone: string): Date | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    }).formatToParts(date)
    const get = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value)
    const fields = [get('year'), get('month'), get('day'), get('hour'), get('minute')] as const
    if (fields.some((value) => !Number.isFinite(value))) return null
    const [year, month, day, hour, minute] = fields
    return new Date(year, month - 1, day, hour, minute)
  } catch {
    return null
  }
}

/** Local calendar date key `YYYY-MM-DD`. */
export function localDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Local midnight on the Monday of `date`'s week (Monday-first). */
export function mondayOf(date: Date): Date {
  const day = date.getDay()
  const offset = day === 0 ? -6 : 1 - day
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset)
}

/** Query window covering the current Mon–Sun week plus tomorrow (for evening "Tomorrow starts…"). */
export function todayWeekQueryRange(now: Date): { from: string; to: string } {
  const mon = mondayOf(now)
  const weekEnd = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 7)
  const afterTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2)
  const to = afterTomorrow.getTime() > weekEnd.getTime() ? afterTomorrow : weekEnd
  return { from: mon.toISOString(), to: to.toISOString() }
}

/**
 * Filters `events` to `now`'s local day, sorts all-day entries first and timed
 * entries chronologically, and resolves `current`, `next`, and remaining counts.
 */
export function dayAgenda(events: readonly CalendarEventItem[], now: Date): DayAgendaResult {
  const todayKey = localDateKey(now)
  const nowMs = now.getTime()

  const sorted = events
    .filter((event) => localDateKey(new Date(event.startsAt)) === todayKey)
    .sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1
      const startDiff = Date.parse(a.startsAt) - Date.parse(b.startsAt)
      if (startDiff !== 0) return startDiff
      const endDiff = Date.parse(a.endsAt) - Date.parse(b.endsAt)
      if (endDiff !== 0) return endDiff
      if (a.type !== b.type) {
        if (a.type === 'LESSON') return -1
        if (b.type === 'LESSON') return 1
      }
      return 0
    })

  const hasNow = sorted.some((event) => {
    if (event.allDay) return false
    const start = Date.parse(event.startsAt)
    const end = Date.parse(event.endsAt)
    return start <= nowMs && end > nowMs
  })

  let nextMarked = false
  const rows: AgendaRow[] = sorted.map((event) => {
    const prep = prepState(event)
    if (event.allDay) {
      return { event, state: 'upcoming', prep, progress: null, startsInMinutes: null }
    }

    const start = Date.parse(event.startsAt)
    const end = Date.parse(event.endsAt)
    if (end <= nowMs) {
      return { event, state: 'past', prep, progress: null, startsInMinutes: null }
    }
    if (start <= nowMs && end > nowMs) {
      const span = Math.max(1, end - start)
      const progress = Math.max(0, Math.min(100, Math.round(((nowMs - start) / span) * 100)))
      return { event, state: 'now', prep, progress, startsInMinutes: null }
    }

    const startsInMinutes = Math.max(1, Math.round((start - nowMs) / 60_000))
    const state: AgendaRowState = !hasNow && !nextMarked ? 'next' : 'upcoming'
    if (state === 'next') nextMarked = true
    return { event, state, prep, progress: null, startsInMinutes }
  })

  const nowRows = rows.filter((row) => row.state === 'now')
  const current = nowRows.find((row) => row.event.type === 'LESSON') ?? nowRows[0] ?? null

  const futureRows = rows.filter((row) => !row.event.allDay && Date.parse(row.event.startsAt) > nowMs)
  const next = futureRows[0] ?? null

  const lessonRows = rows.filter((row) => row.event.type === 'LESSON')
  const totalLessons = lessonRows.length
  const remainingLessons = lessonRows.filter((row) => row.state !== 'past')
  const left = remainingLessons.length
  const unprepared = remainingLessons.filter((row) => row.prep === 'none').length

  return { rows, current, next, left, unprepared, totalLessons }
}

/** Mon–Sat week strip (plus Sunday only if Sunday has at least one event). */
export function weekStrip(events: readonly CalendarEventItem[], weekStart: Date): WeekDay[] {
  const mon = mondayOf(weekStart)
  const byDate = new Map<string, CalendarEventItem[]>()

  for (const event of events) {
    const key = localDateKey(new Date(event.startsAt))
    const list = byDate.get(key)
    if (list) list.push(event)
    else byDate.set(key, [event])
  }

  const sundayDate = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6)
  const sundayKey = localDateKey(sundayDate)
  const includeSunday = (byDate.get(sundayKey)?.length ?? 0) > 0
  const count = includeSunday ? 7 : 6

  const days: WeekDay[] = []
  for (let i = 0; i < count; i++) {
    const dateObj = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)
    const date = localDateKey(dateObj)
    const lessons = (byDate.get(date) ?? [])
      .filter((event) => event.type === 'LESSON')
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    days.push({
      date,
      dayOfWeek: i + 1,
      lessonCount: lessons.length,
      preps: lessons.map(prepState),
    })
  }
  return days
}

/** First timed lesson tomorrow, used when today has no remaining lessons. */
export function nextDayFirstLesson(events: readonly CalendarEventItem[], now: Date): CalendarEventItem | null {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const tomorrowKey = localDateKey(tomorrow)
  const candidates = events
    .filter(
      (event) =>
        !event.allDay &&
        event.type === 'LESSON' &&
        localDateKey(new Date(event.startsAt)) === tomorrowKey,
    )
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
  return candidates[0] ?? null
}

/** Groups flagged students by class, capped at `max` entries for Today's attention list. */
export function groupAttention(students: readonly AttentionStudent[], max = 3): AttentionGroup[] {
  const byClass = new Map<string, AttentionStudent[]>()
  for (const student of students) {
    const list = byClass.get(student.classroomId)
    if (list) list.push(student)
    else byClass.set(student.classroomId, [student])
  }

  const groups: AttentionGroup[] = []
  for (const [classroomId, list] of byClass) {
    const first = list[0]!
    const href =
      list.length === 1
        ? routes.student(first.studentId, { classroomId })
        : routes.classSupport(classroomId)
    groups.push({
      id: classroomId,
      classroomId,
      classroomName: first.classroomName,
      students: list,
      primaryReason: first.reason,
      href,
    })
    if (groups.length >= max) break
  }
  return groups
}

const TITLE_BREAK = /\s+[—–|]\s+|\s+-\s+/

function sameText(a: string, b: string): boolean {
  return a.localeCompare(b, undefined, { sensitivity: 'base' }) === 0
}

/** Splits an event title and its optional classroom into class label, subject, and topic. */
export function describeEventLines(
  event: Pick<CalendarEventItem, 'title' | 'classroomId'>,
  classrooms: ReadonlyMap<string, DashboardClassroom>,
): { primary: string; topic: string | null; subject: string | null } {
  const title = event.title.trim()
  const match = TITLE_BREAK.exec(title)
  const head = match ? title.slice(0, match.index).trim() : title
  const tail = match ? title.slice(match.index + match[0].length).trim() : ''
  const classroom = event.classroomId ? classrooms.get(event.classroomId) : undefined

  if (classroom) {
    const subject = classroom.subject?.trim() || null
    const full = subject && !classroom.name.toLowerCase().includes(subject.toLowerCase())
      ? `${classroom.name} · ${subject}`
      : classroom.name

    let topic: string | null = title || null
    if (!title || sameText(title, classroom.name) || sameText(title, full)) {
      topic = null
    } else if (match && (sameText(head, classroom.name) || sameText(head, full))) {
      topic = tail || null
    }
    return { primary: classroom.name, topic, subject }
  }

  if (match && head && tail) {
    return { primary: head, topic: tail, subject: null }
  }
  return { primary: title, topic: null, subject: null }
}
