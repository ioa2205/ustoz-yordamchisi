import { describe, expect, it } from 'vitest'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import {
  defaultSchoolYearEnd,
  hasSundayEvents,
  isValidDateKey,
  layoutDay,
  monthGridDays,
  movedEventRange,
  nowLine,
  queryRangeForView,
  snapMinutes,
  stepDate,
  timeAxis,
  weekDays,
} from '@/surfaces/week/week-model'
import { expandWeekly, MAX_SERIES_OCCURRENCES } from '@/surfaces/week/series'

function makeEvent(
  id: string,
  day: number,
  startHour: number,
  startMin: number,
  endHour: number,
  endMin: number,
  overrides: Partial<CalendarEventItem> = {},
): CalendarEventItem {
  return {
    id,
    title: `Event ${id}`,
    description: null,
    location: null,
    type: 'LESSON',
    startsAt: new Date(2026, 10, day, startHour, startMin, 0, 0).toISOString(),
    endsAt: new Date(2026, 10, day, endHour, endMin, 0, 0).toISOString(),
    allDay: false,
    categoryId: null,
    classroomId: 'c1',
    lessonPlanId: null,
    seriesId: null,
    lessonPlan: null,
    ...overrides,
  }
}

describe('weekDays & hasSundayEvents', () => {
  it('returns Monday–Saturday when sunday is false', () => {
    // 2026-11-25 is Wednesday
    expect(weekDays('2026-11-25', { sunday: false })).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
    ])
  })

  it('includes Sunday when sunday is true, even if queried on Sunday itself', () => {
    expect(weekDays('2026-11-29', { sunday: true })).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
    ])
  })

  it('detects events falling on Sunday of the active week', () => {
    const mon = makeEvent('e1', 23, 9, 0, 9, 45)
    const sun = makeEvent('e2', 29, 10, 0, 11, 0)
    expect(hasSundayEvents([mon], '2026-11-25')).toBe(false)
    expect(hasSundayEvents([mon, sun], '2026-11-25')).toBe(true)
  })
})

describe('timeAxis', () => {
  it('defaults to 08:00–18:00 when empty or inside default hours', () => {
    expect(timeAxis([])).toEqual({ start: 480, end: 1080 })
    expect(timeAxis([makeEvent('e1', 23, 9, 0, 16, 30)])).toEqual({ start: 480, end: 1080 })
  })

  it('widens to whole hours for early or late timed events and ignores allDay', () => {
    const early = makeEvent('e1', 23, 6, 30, 7, 15)
    const late = makeEvent('e2', 23, 19, 10, 20, 20)
    const allDay = makeEvent('e3', 23, 0, 0, 23, 59, { allDay: true })
    expect(timeAxis([early, late, allDay])).toEqual({ start: 360, end: 1260 })
  })
})

describe('layoutDay', () => {
  it('places non-overlapping events in single column', () => {
    const a = makeEvent('a', 23, 8, 30, 9, 15)
    const b = makeEvent('b', 23, 9, 15, 10, 0)
    expect(layoutDay([b, a])).toEqual([
      { event: a, top: 510, height: 45, col: 0, cols: 1 },
      { event: b, top: 555, height: 45, col: 0, cols: 1 },
    ])
  })

  it('splits overlapping chains into shared column counts while keeping separate clusters independent', () => {
    const e1 = makeEvent('e1', 23, 9, 0, 10, 30)
    const e2 = makeEvent('e2', 23, 9, 30, 10, 15)
    const e3 = makeEvent('e3', 23, 10, 15, 11, 0) // reuses e2's col inside same cluster!
    const solo = makeEvent('e4', 23, 13, 0, 13, 45)
    const allDay = makeEvent('e5', 23, 0, 0, 23, 59, { allDay: true })

    const result = layoutDay([solo, e2, e3, e1, allDay])
    expect(result).toHaveLength(4)
    expect(result.find((p) => p.event.id === 'e1')).toMatchObject({ col: 0, cols: 2 })
    expect(result.find((p) => p.event.id === 'e2')).toMatchObject({ col: 1, cols: 2 })
    expect(result.find((p) => p.event.id === 'e3')).toMatchObject({ col: 1, cols: 2 })
    expect(result.find((p) => p.event.id === 'e4')).toMatchObject({ col: 0, cols: 1 })
  })
})

describe('nowLine', () => {
  it('returns null when unmounted or outside axis bounds', () => {
    expect(nowLine(null, { start: 480, end: 1080 })).toBeNull()
    expect(nowLine(new Date(2026, 10, 23, 7, 59), { start: 480, end: 1080 })).toBeNull()
    expect(nowLine(new Date(2026, 10, 23, 18, 1), { start: 480, end: 1080 })).toBeNull()
  })

  it('computes percentage within the axis', () => {
    expect(nowLine(new Date(2026, 10, 23, 13, 0), { start: 480, end: 1080 })).toBe(50)
    expect(nowLine(new Date(2026, 10, 23, 8, 0), { start: 480, end: 1080 })).toBe(0)
  })
})

describe('date & move helpers', () => {
  it('validates date keys and steps views accurately', () => {
    expect(isValidDateKey('2026-11-23')).toBe(true)
    expect(isValidDateKey('2026-02-30')).toBe(false)
    expect(stepDate('day', '2026-11-23', 1)).toBe('2026-11-24')
    expect(stepDate('week', '2026-11-23', -1)).toBe('2026-11-16')
    expect(stepDate('month', '2026-01-31', 1)).toBe('2026-02-28')
    expect(monthGridDays('2026-11-23').length).toBe(42)
    expect(queryRangeForView('week', '2026-11-25').from).toBe(
      new Date(2026, 10, 23, 0, 0, 0, 0).toISOString(),
    )
  })

  it('snaps to 5 minutes, moves events keeping duration, and resolves school-year end', () => {
    expect(snapMinutes(543)).toBe(545)
    expect(snapMinutes(542)).toBe(540)

    const e = makeEvent('m1', 23, 9, 0, 9, 45)
    const moved = movedEventRange(e, '2026-11-25', 632) // snaps to 630 = 10:30
    expect(new Date(moved.startsAt).getHours()).toBe(10)
    expect(new Date(moved.startsAt).getMinutes()).toBe(30)
    expect(new Date(moved.endsAt).getHours()).toBe(11)
    expect(new Date(moved.endsAt).getMinutes()).toBe(15)

    expect(defaultSchoolYearEnd('2026-11-23')).toBe('2027-05-31')
    expect(defaultSchoolYearEnd('2027-02-15')).toBe('2027-05-31')
  })
})

describe('expandWeekly', () => {
  it('expands selected weekdays inclusively in local time', () => {
    // 2026-11-23 is Mon, 2026-11-29 is Sun
    const res = expandWeekly({
      weekdays: [1, 3, 7], // Mon, Wed, Sun
      start: '09:00',
      end: '09:45',
      from: '2026-11-23',
      until: '2026-11-29',
    })
    expect(res.truncated).toBe(false)
    expect(res.occurrences).toHaveLength(3)
    expect(new Date(res.occurrences[0]!.startsAt).getDate()).toBe(23)
    expect(new Date(res.occurrences[0]!.startsAt).getHours()).toBe(9)
    expect(new Date(res.occurrences[1]!.startsAt).getDate()).toBe(25)
    expect(new Date(res.occurrences[2]!.startsAt).getDate()).toBe(29)
    expect(new Date(res.occurrences[2]!.endsAt).getMinutes()).toBe(45)
  })

  it('returns empty for inverted date or time ranges or empty weekdays', () => {
    expect(
      expandWeekly({
        weekdays: [1],
        start: '10:00',
        end: '09:00',
        from: '2026-11-23',
        until: '2026-11-30',
      }),
    ).toEqual({ occurrences: [], truncated: false })

    expect(
      expandWeekly({
        weekdays: [],
        start: '09:00',
        end: '09:45',
        from: '2026-11-23',
        until: '2026-11-30',
      }),
    ).toEqual({ occurrences: [], truncated: false })
  })

  it('allows up to 400 occurrences without truncating, and truncates past 400', () => {
    // 400 consecutive days: 2026-01-01 + 399 days = 2027-02-04
    const exact = expandWeekly({
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      start: '08:00',
      end: '08:45',
      from: '2026-01-01',
      until: '2027-02-04',
    })
    expect(exact.occurrences).toHaveLength(MAX_SERIES_OCCURRENCES)
    expect(exact.truncated).toBe(false)

    const over = expandWeekly({
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      start: '08:00',
      end: '08:45',
      from: '2026-01-01',
      until: '2027-02-05',
    })
    expect(over.occurrences).toHaveLength(MAX_SERIES_OCCURRENCES)
    expect(over.truncated).toBe(true)
  })
})
