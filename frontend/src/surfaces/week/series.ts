import { parseLocalDate } from './week-model'

export const MAX_SERIES_OCCURRENCES = 400
const MAX_SCAN_DAYS = 3650

const TIME_RE = /^(\d{2}):(\d{2})$/

function parseClockMinutes(clock: string): { hour: number; minute: number; total: number } | null {
  const m = TIME_RE.exec(clock)
  if (!m) return null
  const hour = Number(m[1])
  const minute = Number(m[2])
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null
  return { hour, minute, total: hour * 60 + minute }
}

/**
 * Expands weekly timetable occurrences in the viewer's local timezone over an
 * inclusive `[from, until]` date range (`weekdays`: `1 = Monday … 7 = Sunday`).
 * Caps output at 400 items and flags `truncated: true` when more match.
 */
export function expandWeekly(input: {
  weekdays: number[]
  start: string
  end: string
  from: string
  until: string
}): { occurrences: { startsAt: string; endsAt: string }[]; truncated: boolean } {
  const startClock = parseClockMinutes(input.start)
  const endClock = parseClockMinutes(input.end)
  const fromDate = parseLocalDate(input.from)
  const untilDate = parseLocalDate(input.until)

  if (
    !startClock ||
    !endClock ||
    endClock.total <= startClock.total ||
    Number.isNaN(fromDate.getTime()) ||
    Number.isNaN(untilDate.getTime()) ||
    fromDate.getTime() > untilDate.getTime()
  ) {
    return { occurrences: [], truncated: false }
  }

  const weekdaySet = new Set(input.weekdays.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))
  if (weekdaySet.size === 0) {
    return { occurrences: [], truncated: false }
  }

  const occurrences: { startsAt: string; endsAt: string }[] = []
  const cursor = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate())
  const untilTime = untilDate.getTime()

  for (let scanned = 0; scanned <= MAX_SCAN_DAYS && cursor.getTime() <= untilTime; scanned++) {
    const isoDay = ((cursor.getDay() + 6) % 7) + 1
    if (weekdaySet.has(isoDay)) {
      if (occurrences.length >= MAX_SERIES_OCCURRENCES) {
        return { occurrences, truncated: true }
      }
      const startsAt = new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate(),
        startClock.hour,
        startClock.minute,
        0,
        0,
      )
      const endsAt = new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate(),
        endClock.hour,
        endClock.minute,
        0,
        0,
      )
      occurrences.push({
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      })
    }
    cursor.setDate(cursor.getDate() + 1)
  }

  return { occurrences, truncated: false }
}
