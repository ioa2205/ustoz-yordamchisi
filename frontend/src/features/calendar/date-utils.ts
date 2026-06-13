export type CalendarView = 'month' | 'week' | 'day' | 'agenda'

export function startOfDay(d: Date): Date {
  const out = new Date(d)
  out.setHours(0, 0, 0, 0)
  return out
}

export function addDays(d: Date, n: number): Date {
  const out = new Date(d)
  out.setDate(out.getDate() + n)
  return out
}

export function addMinutes(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 60_000)
}

/** Monday-based start of the week containing `d`. */
export function startOfWeek(d: Date): Date {
  const out = startOfDay(d)
  const day = (out.getDay() + 6) % 7 // 0 = Monday
  return addDays(out, -day)
}

export function startOfMonth(d: Date): Date {
  const out = startOfDay(d)
  out.setDate(1)
  return out
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()
}

/** 6×7 matrix of days for the month grid, Monday-first. */
export function buildMonthMatrix(anchor: Date): Date[][] {
  const first = startOfWeek(startOfMonth(anchor))
  const weeks: Date[][] = []
  for (let w = 0; w < 6; w += 1) {
    const week: Date[] = []
    for (let d = 0; d < 7; d += 1) week.push(addDays(first, w * 7 + d))
    weeks.push(week)
  }
  return weeks
}

export function buildWeekDays(anchor: Date): Date[] {
  const start = startOfWeek(anchor)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function rangeForView(view: CalendarView, anchor: Date): { from: Date; to: Date } {
  if (view === 'day') {
    const from = startOfDay(anchor)
    return { from, to: addDays(from, 1) }
  }
  if (view === 'week') {
    const from = startOfWeek(anchor)
    return { from, to: addDays(from, 7) }
  }
  const from = startOfWeek(startOfMonth(anchor))
  return { from, to: addDays(from, 42) }
}

export function stepAnchor(view: CalendarView, anchor: Date, dir: -1 | 1): Date {
  if (view === 'day') return addDays(anchor, dir)
  if (view === 'week') return addDays(anchor, dir * 7)
  const out = new Date(anchor)
  out.setMonth(out.getMonth() + dir)
  return out
}

export function minutesSinceMidnight(d: Date): number {
  return d.getHours() * 60 + d.getMinutes()
}

/** Time-of-day label, e.g. "9:05 AM". */
export function formatTime(d: Date): string {
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

export function formatHour(hour: number): string {
  const d = new Date()
  d.setHours(hour, 0, 0, 0)
  return d.toLocaleTimeString(undefined, { hour: 'numeric' })
}

export function formatMonthTitle(anchor: Date): string {
  return anchor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

export function formatDayTitle(anchor: Date): string {
  return anchor.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
}

/** `YYYY-MM-DDTHH:mm` for a datetime-local input (local time). */
export function toLocalInputValue(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

interface EventTimes {
  startsAt: string
  endsAt: string
}

/** Move an event to `targetDay`, preserving its time-of-day and duration. */
export function moveEventToDay(event: EventTimes, targetDay: Date): EventTimes {
  const start = new Date(event.startsAt)
  const durationMs = new Date(event.endsAt).getTime() - start.getTime()
  const newStart = new Date(targetDay)
  newStart.setHours(start.getHours(), start.getMinutes(), 0, 0)
  return {
    startsAt: newStart.toISOString(),
    endsAt: new Date(newStart.getTime() + Math.max(0, durationMs)).toISOString(),
  }
}

/** Shift both ends by whole minutes (drag-to-move on a time grid). */
export function shiftEventByMinutes(event: EventTimes, deltaMinutes: number): EventTimes {
  return {
    startsAt: addMinutes(new Date(event.startsAt), deltaMinutes).toISOString(),
    endsAt: addMinutes(new Date(event.endsAt), deltaMinutes).toISOString(),
  }
}

/** Resize the end (drag-to-resize), keeping at least 15 minutes. */
export function resizeEventEnd(event: EventTimes, deltaMinutes: number): EventTimes {
  const start = new Date(event.startsAt)
  const end = addMinutes(new Date(event.endsAt), deltaMinutes)
  const min = addMinutes(start, 15)
  return {
    startsAt: event.startsAt,
    endsAt: (end.getTime() < min.getTime() ? min : end).toISOString(),
  }
}
