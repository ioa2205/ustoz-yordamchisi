import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { WeekView } from '@/lib/routes'
import {
  describeEventLines,
  localDateKey,
  mondayOf,
  prepState,
  type PrepState,
} from '@/surfaces/today/today-model'

export { describeEventLines, localDateKey, mondayOf, prepState, type PrepState }

export interface Placed {
  event: CalendarEventItem
  top: number
  height: number
  col: number
  cols: number
}

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const MINUTES_PER_DAY = 24 * 60
const DEFAULT_AXIS_START = 8 * 60
const DEFAULT_AXIS_END = 18 * 60

/** True when `value` is a valid calendar date formatted as `YYYY-MM-DD`. */
export function isValidDateKey(value: string | undefined): value is string {
  if (!value) return false
  const m = DATE_KEY_RE.exec(value)
  if (!m) return false
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  const d = new Date(year, month - 1, day)
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day
}

/** Parses `YYYY-MM-DD` as local midnight without UTC day-shift. */
export function parseLocalDate(ymd: string): Date {
  const m = DATE_KEY_RE.exec(ymd)
  if (!m) return new Date(NaN)
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  const d = new Date(year, month - 1, day)
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return new Date(NaN)
  }
  return d
}

/** Adds `deltaDays` local calendar days to a `YYYY-MM-DD` key. */
export function addDaysToKey(ymd: string, deltaDays: number): string {
  const d = parseLocalDate(ymd)
  if (Number.isNaN(d.getTime())) return ymd
  return localDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + deltaDays))
}

/** Monday-first `YYYY-MM-DD` dates for the week containing `date` (6 days unless `opts.sunday`). */
export function weekDays(date: string, opts: { sunday: boolean }): string[] {
  const base = parseLocalDate(date)
  if (Number.isNaN(base.getTime())) return []
  const mon = mondayOf(base)
  const count = opts.sunday ? 7 : 6
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    out.push(localDateKey(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)))
  }
  return out
}

/** True when `date`'s Monday–Sunday week contains at least one event starting on Sunday. */
export function hasSundayEvents(events: readonly CalendarEventItem[], date: string): boolean {
  const base = parseLocalDate(date)
  if (Number.isNaN(base.getTime())) return false
  const mon = mondayOf(base)
  const sunKey = localDateKey(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6))
  return events.some((event) => localDateKey(new Date(event.startsAt)) === sunKey)
}

/**
 * Visible hour bounds in minutes since midnight. Defaults to 08:00–18:00 and
 * widens to whole hours to fit every timed event.
 */
export function timeAxis(events: readonly CalendarEventItem[]): { start: number; end: number } {
  let start = DEFAULT_AXIS_START
  let end = DEFAULT_AXIS_END

  for (const event of events) {
    if (event.allDay) continue
    const s = new Date(event.startsAt)
    const e = new Date(event.endsAt)
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) continue
    const sMin = s.getHours() * 60 + s.getMinutes()
    const durMin = Math.max(0, Math.round((e.getTime() - s.getTime()) / 60_000))
    const eMin = Math.min(MINUTES_PER_DAY, sMin + durMin)
    start = Math.min(start, Math.floor(sMin / 60) * 60)
    end = Math.max(end, Math.ceil(eMin / 60) * 60)
  }

  return {
    start: Math.max(0, start),
    end: Math.min(MINUTES_PER_DAY, Math.max(start + 60, end)),
  }
}

/**
 * Places one day's timed events into non-overlapping horizontal columns within
 * each connected overlap cluster. All-day entries are ignored.
 */
export function layoutDay(events: readonly CalendarEventItem[]): Placed[] {
  const timed = events
    .filter((event) => !event.allDay)
    .map((event) => {
      const s = new Date(event.startsAt)
      const e = new Date(event.endsAt)
      const top = s.getHours() * 60 + s.getMinutes()
      const durMin = Math.round((e.getTime() - s.getTime()) / 60_000)
      const height = Math.max(15, Math.min(Math.max(15, MINUTES_PER_DAY - top), durMin))
      return { event, top, height }
    })
    .sort(
      (a, b) =>
        a.top - b.top ||
        b.height - a.height ||
        a.event.id.localeCompare(b.event.id),
    )

  const placed: Placed[] = []
  let cluster: Array<{ event: CalendarEventItem; top: number; height: number; col: number }> = []
  let colEnds: number[] = []
  let clusterEnd = -1

  const flush = () => {
    if (cluster.length === 0) return
    const cols = Math.max(1, colEnds.length)
    for (const item of cluster) {
      placed.push({ event: item.event, top: item.top, height: item.height, col: item.col, cols })
    }
    cluster = []
    colEnds = []
    clusterEnd = -1
  }

  for (const item of timed) {
    if (cluster.length > 0 && item.top >= clusterEnd) {
      flush()
    }
    let assigned = colEnds.findIndex((colEnd) => colEnd <= item.top)
    if (assigned === -1) {
      assigned = colEnds.length
      colEnds.push(item.top + item.height)
    } else {
      colEnds[assigned] = item.top + item.height
    }
    cluster.push({ ...item, col: assigned })
    clusterEnd = Math.max(clusterEnd, item.top + item.height)
  }

  flush()
  return placed
}

/** Percentage offset (0–100) for the current time line within `axis`, or `null` when out of range / unmounted. */
export function nowLine(
  now: Date | null,
  axis: { start: number; end: number },
): number | null {
  if (!now || axis.end <= axis.start) return null
  const mins = now.getHours() * 60 + now.getMinutes()
  if (mins < axis.start || mins > axis.end) return null
  return ((mins - axis.start) / (axis.end - axis.start)) * 100
}

/** Monday-first `YYYY-MM-DD` grid covering the full calendar month of `date` (35 or 42 days). */
export function monthGridDays(date: string): string[] {
  const base = parseLocalDate(date)
  if (Number.isNaN(base.getTime())) return []
  const first = new Date(base.getFullYear(), base.getMonth(), 1)
  const last = new Date(base.getFullYear(), base.getMonth() + 1, 0)
  const gridStart = mondayOf(first)
  const lastMonday = mondayOf(last)
  const totalDays = Math.round((lastMonday.getTime() - gridStart.getTime()) / 86_400_000) + 7
  const out: string[] = []
  for (let i = 0; i < totalDays; i++) {
    out.push(
      localDateKey(new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i)),
    )
  }
  return out
}

/** ISO query range covering the active view (week & day fetch the full Mon–Sun week). */
export function queryRangeForView(view: WeekView, date: string): { from: string; to: string } {
  const base = parseLocalDate(date)
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base
  if (view === 'month') {
    const days = monthGridDays(localDateKey(safeBase))
    const first = parseLocalDate(days[0]!)
    const last = parseLocalDate(days[days.length - 1]!)
    const to = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1)
    return { from: first.toISOString(), to: to.toISOString() }
  }
  const mon = mondayOf(safeBase)
  const spanDays = view === 'list' ? 28 : 7
  const to = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + spanDays)
  return { from: mon.toISOString(), to: to.toISOString() }
}

/** Steps `date` backward or forward by one period of `view`. */
export function stepDate(view: WeekView, date: string, dir: -1 | 1): string {
  const d = parseLocalDate(date)
  if (Number.isNaN(d.getTime())) return date
  if (view === 'day') {
    return localDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + dir))
  }
  if (view === 'week' || view === 'list') {
    return localDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + dir * 7))
  }
  const targetFirst = new Date(d.getFullYear(), d.getMonth() + dir, 1)
  const lastDayOfTarget = new Date(
    targetFirst.getFullYear(),
    targetFirst.getMonth() + 1,
    0,
  ).getDate()
  return localDateKey(
    new Date(targetFirst.getFullYear(), targetFirst.getMonth(), Math.min(d.getDate(), lastDayOfTarget)),
  )
}

/** Snaps `minutes` to the nearest `step` (default 5 minutes). */
export function snapMinutes(minutes: number, step = 5): number {
  return Math.round(minutes / step) * step
}

/**
 * Computes new ISO `{ startsAt, endsAt }` when moving `event` onto `targetDate`
 * starting at `startMinutes` from local midnight, keeping its original duration.
 */
export function movedEventRange(
  event: Pick<CalendarEventItem, 'startsAt' | 'endsAt'>,
  targetDate: string,
  startMinutes: number,
): { startsAt: string; endsAt: string } {
  const target = parseLocalDate(targetDate)
  const oldStart = Date.parse(event.startsAt)
  const oldEnd = Date.parse(event.endsAt)
  const durationMin = Math.max(5, Math.round((oldEnd - oldStart) / 60_000))
  const maxStart = Math.max(0, MINUTES_PER_DAY - durationMin)
  const clampedStart = Math.max(0, Math.min(maxStart, snapMinutes(startMinutes)))
  const start = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate(),
    Math.floor(clampedStart / 60),
    clampedStart % 60,
    0,
    0,
  )
  const end = new Date(start.getTime() + durationMin * 60_000)
  return { startsAt: start.toISOString(), endsAt: end.toISOString() }
}

/** May 31 of the current school year (June–December points to next calendar year). */
export function defaultSchoolYearEnd(fromDate: string): string {
  const d = parseLocalDate(fromDate)
  if (Number.isNaN(d.getTime())) return fromDate
  const month = d.getMonth() + 1
  const year = month >= 6 ? d.getFullYear() + 1 : d.getFullYear()
  return `${year}-05-31`
}
