import type { RiskLevel, RiskScore } from '@app/types'

/**
 * The dashboard's data rules, kept free of React so they can be tested on
 * their own: how a calendar entry becomes an agenda row, which entry is "next",
 * and which students count as needing attention.
 */

export type WidgetStatus = 'loading' | 'error' | 'ready'

export interface DashboardEvent {
  id: string
  title: string
  startsAt: string
  endsAt: string
  allDay: boolean
  location: string | null
  type: string
  classroomId: string | null
}

export interface DashboardClassroom {
  id: string
  name: string
  subject?: string | undefined
}

/** done → already over · now → under way · next → the one to get ready for · later */
export type EventState = 'done' | 'now' | 'next' | 'later'

export interface AgendaItem extends DashboardEvent {
  state: EventState
  /** First line — the class. */
  heading: string
  /** Second line — the topic, when the entry names one. */
  topic: string | null
}

// ---------------------------------------------------------------------------
// The day
// ---------------------------------------------------------------------------

/** `YYYY-MM-DD` of a timestamp in the viewer's timezone. */
export function localDayKey(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Local midnight to the next local midnight, for a `YYYY-MM-DD` key. */
export function dayRange(key: string): { from: string; to: string } {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  const start = new Date(y, m - 1, d)
  const end = new Date(y, m - 1, d + 1)
  return { from: start.toISOString(), to: end.toISOString() }
}

// Teachers title entries "Matematika 7-A — Kasrlar": the dash is where the
// class ends and the topic begins. Middots and bullets usually *join* a class
// to its subject ("9-A · Algebra"), so they are not treated as breaks.
const TITLE_BREAK = /\s+[—–|]\s+|\s+-\s+/

function sameText(a: string, b: string) {
  return a.localeCompare(b, undefined, { sensitivity: 'base' }) === 0
}

export function classroomLabel(classroom: DashboardClassroom): string {
  const subject = classroom.subject?.trim()
  if (!subject || classroom.name.toLowerCase().includes(subject.toLowerCase())) {
    return classroom.name
  }
  return `${classroom.name} • ${subject}`
}

/**
 * Two lines from one calendar entry, set the way the concept sets a lesson:
 * the class first, the topic under it.
 */
export function describeEvent(
  event: Pick<DashboardEvent, 'title' | 'classroomId'>,
  classrooms: ReadonlyMap<string, DashboardClassroom>,
): { heading: string; topic: string | null } {
  const title = event.title.trim()
  const match = TITLE_BREAK.exec(title)
  const head = match ? title.slice(0, match.index).trim() : title
  const tail = match ? title.slice(match.index + match[0].length).trim() : ''
  const classroom = event.classroomId ? classrooms.get(event.classroomId) : undefined

  if (classroom) {
    const heading = classroomLabel(classroom)
    // Don't repeat the class as its own topic.
    if (sameText(title, classroom.name) || sameText(title, heading)) return { heading, topic: null }
    if (match && (sameText(head, classroom.name) || sameText(head, heading))) {
      return { heading, topic: tail || null }
    }
    return { heading, topic: title }
  }
  if (match && head && tail) return { heading: head, topic: tail }
  return { heading: title, topic: null }
}

/**
 * Orders the day and marks each entry. Only one entry is ever the focus: a
 * lesson under way, or failing that the first one still to come. All-day
 * entries sit at the top and never take the focus — they have no start to
 * count down to.
 */
export function buildAgenda(
  events: readonly DashboardEvent[],
  classrooms: ReadonlyMap<string, DashboardClassroom>,
  nowMs: number,
): AgendaItem[] {
  const sorted = [...events].sort((a, b) => {
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1
    return Date.parse(a.startsAt) - Date.parse(b.startsAt)
  })
  const running = (e: DashboardEvent) =>
    !e.allDay && Date.parse(e.startsAt) <= nowMs && Date.parse(e.endsAt) > nowMs
  let focusTaken = sorted.some(running)

  return sorted.map((event) => {
    let state: EventState = 'later'
    if (!event.allDay) {
      if (Date.parse(event.endsAt) <= nowMs) state = 'done'
      else if (running(event)) state = 'now'
      else if (!focusTaken) {
        state = 'next'
        focusTaken = true
      }
    }
    return { ...event, state, ...describeEvent(event, classrooms) }
  })
}

export function focusOf(agenda: readonly AgendaItem[]): AgendaItem | null {
  return agenda.find((item) => item.state === 'now') ?? agenda.find((item) => item.state === 'next') ?? null
}

// ---------------------------------------------------------------------------
// Students who need attention
// ---------------------------------------------------------------------------

export type AttentionReason =
  | { kind: 'grades' }
  | { kind: 'missing'; count: number }
  | { kind: 'attendance'; rate: number }
  | { kind: 'work' }

export interface AttentionStudent {
  studentId: string
  name: string
  classroomId: string
  classroomName: string | null
  level: RiskLevel
  composite: number
  reason: AttentionReason | null
  /** Recent average on graded work, as a percentage — the number in the concept's row. */
  average: number | null
}

const FLAGGED: ReadonlySet<RiskLevel> = new Set<RiskLevel>(['HIGH', 'CRITICAL'])

// Each factor's ceiling in the backend's scoring (risk-scoring.service.ts), so
// the dominant reason is the factor closest to its own maximum, not simply the
// one with the biggest raw number.
const FACTOR_MAX = { gradeTrend: 30, missingWork: 25, attendance: 20, recentPerformance: 15 } as const

function numberAt(source: unknown, ...path: string[]): number | null {
  let node: unknown = source
  for (const key of path) {
    if (!node || typeof node !== 'object') return null
    node = (node as Record<string, unknown>)[key]
  }
  return typeof node === 'number' && Number.isFinite(node) ? node : null
}

export function reasonOf(score: RiskScore): AttentionReason | null {
  const ranked = (
    [
      ['gradeTrend', score.gradeTrendScore],
      ['missingWork', score.missingWorkScore],
      ['attendance', score.attendanceScore],
      ['recentPerformance', score.recentPerformanceScore],
    ] as const
  )
    .map(([key, value]) => [key, (value ?? 0) / FACTOR_MAX[key]] as const)
    .sort((a, b) => b[1] - a[1])
  const top = ranked[0]
  if (!top || top[1] <= 0) return null

  switch (top[0]) {
    case 'missingWork': {
      const count = numberAt(score.factors, 'missingWork', 'count')
      return count && count > 0 ? { kind: 'missing', count } : { kind: 'work' }
    }
    case 'attendance': {
      const rate = numberAt(score.factors, 'attendance', 'attendanceRate')
      return rate === null ? { kind: 'work' } : { kind: 'attendance', rate: Math.round(rate) }
    }
    case 'gradeTrend':
      return { kind: 'grades' }
    default:
      return { kind: 'work' }
  }
}

/**
 * Risk rows are history, newest first, one per recompute. Keep each student's
 * latest row per class, keep the flagged ones, and show a student once — in
 * the class where their risk is highest.
 */
export function pickAttention(
  scores: readonly RiskScore[],
  classrooms: ReadonlyMap<string, DashboardClassroom>,
): AttentionStudent[] {
  const latest = new Map<string, RiskScore>()
  for (const score of [...scores].sort((a, b) => Date.parse(b.computedAt) - Date.parse(a.computedAt))) {
    const key = `${score.classroomId}:${score.studentId}`
    if (!latest.has(key)) latest.set(key, score)
  }

  const byStudent = new Map<string, RiskScore>()
  for (const score of latest.values()) {
    if (!FLAGGED.has(score.level ?? score.riskLevel)) continue
    const seen = byStudent.get(score.studentId)
    if (!seen || score.composite > seen.composite) byStudent.set(score.studentId, score)
  }

  return [...byStudent.values()]
    .sort((a, b) => b.composite - a.composite)
    .map((score) => {
      const average = numberAt(score.factors, 'recentPerformance', 'average')
      return {
        studentId: score.studentId,
        name: score.studentName?.trim() || '—',
        classroomId: score.classroomId,
        classroomName: classrooms.get(score.classroomId)?.name ?? null,
        level: score.level ?? score.riskLevel,
        composite: score.composite,
        reason: reasonOf(score),
        average: average === null ? null : Math.round(average),
      }
    })
}
