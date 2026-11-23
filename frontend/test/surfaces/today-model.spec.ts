import { describe, expect, it } from 'vitest'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { AttentionStudent } from '@/components/dashboard/model'
import {
  dayAgenda,
  describeEventLines,
  groupAttention,
  localDateKey,
  nextDayFirstLesson,
  partOfDay,
  prepState,
  todayWeekQueryRange,
  weekStrip,
} from '@/surfaces/today/today-model'

function ev(overrides: Partial<CalendarEventItem> & { id: string; startsAt: string; endsAt: string }): CalendarEventItem {
  return {
    title: '9-A — Quadratic equations',
    description: null,
    location: 'Room 204',
    type: 'LESSON',
    allDay: false,
    categoryId: null,
    classroomId: 'c1',
    lessonPlanId: null,
    seriesId: null,
    lessonPlan: null,
    ...overrides,
  }
}

function localIso(year: number, monthIndex: number, day: number, hour: number, minute = 0): string {
  return new Date(year, monthIndex, day, hour, minute, 0, 0).toISOString()
}

describe('prepState', () => {
  it('returns not-lesson for non-LESSON event types even if lessonPlan is missing', () => {
    expect(
      prepState(
        ev({
          id: 'm1',
          type: 'MEETING',
          startsAt: localIso(2026, 10, 23, 14, 0),
          endsAt: localIso(2026, 10, 23, 15, 0),
        }),
      ),
    ).toBe('not-lesson')
    expect(
      prepState(
        ev({
          id: 'g1',
          type: 'GOOGLE',
          startsAt: localIso(2026, 10, 23, 16, 0),
          endsAt: localIso(2026, 10, 23, 17, 0),
        }),
      ),
    ).toBe('not-lesson')
  })

  it('distinguishes none, draft (reviewedAt === null), and ready', () => {
    expect(
      prepState(
        ev({
          id: 'l1',
          startsAt: localIso(2026, 10, 23, 8, 30),
          endsAt: localIso(2026, 10, 23, 9, 15),
          lessonPlan: null,
        }),
      ),
    ).toBe('none')

    expect(
      prepState(
        ev({
          id: 'l2',
          startsAt: localIso(2026, 10, 23, 9, 45),
          endsAt: localIso(2026, 10, 23, 10, 30),
          lessonPlanId: 'lp-draft',
          lessonPlan: { id: 'lp-draft', title: 'Draft lesson', reviewedAt: null },
        }),
      ),
    ).toBe('draft')

    expect(
      prepState(
        ev({
          id: 'l3',
          startsAt: localIso(2026, 10, 23, 11, 15),
          endsAt: localIso(2026, 10, 23, 12, 0),
          lessonPlanId: 'lp-ready',
          lessonPlan: { id: 'lp-ready', title: 'Ready lesson', reviewedAt: '2026-11-22T18:00:00Z' },
        }),
      ),
    ).toBe('ready')
  })
})

describe('partOfDay', () => {
  it('maps local hours to morning, afternoon, and evening', () => {
    expect(partOfDay(new Date(2026, 10, 23, 0, 0))).toBe('morning')
    expect(partOfDay(new Date(2026, 10, 23, 11, 59))).toBe('morning')
    expect(partOfDay(new Date(2026, 10, 23, 12, 0))).toBe('afternoon')
    expect(partOfDay(new Date(2026, 10, 23, 16, 59))).toBe('afternoon')
    expect(partOfDay(new Date(2026, 10, 23, 17, 0))).toBe('evening')
    expect(partOfDay(new Date(2026, 10, 23, 23, 59))).toBe('evening')
  })
})

describe('dayAgenda', () => {
  const mondayMorning = new Date(2026, 10, 23, 10, 5) // Mon Nov 23, 10:05

  it('orders all-day entries first, computes current/next/past, progress, and counts', () => {
    const events: CalendarEventItem[] = [
      ev({
        id: 'upcoming-none',
        startsAt: localIso(2026, 10, 23, 11, 15),
        endsAt: localIso(2026, 10, 23, 12, 0),
        lessonPlan: null,
      }),
      ev({
        id: 'now-draft',
        startsAt: localIso(2026, 10, 23, 9, 45),
        endsAt: localIso(2026, 10, 23, 10, 30),
        lessonPlanId: 'lp2',
        lessonPlan: { id: 'lp2', title: 'Quadratics', reviewedAt: null },
      }),
      ev({
        id: 'past-ready',
        startsAt: localIso(2026, 10, 23, 8, 30),
        endsAt: localIso(2026, 10, 23, 9, 15),
        lessonPlanId: 'lp1',
        lessonPlan: { id: 'lp1', title: 'Linear', reviewedAt: '2026-11-20T10:00:00Z' },
      }),
      ev({
        id: 'all-day-note',
        type: 'OTHER',
        title: 'Exam schedule',
        allDay: true,
        startsAt: localIso(2026, 10, 23, 0, 0),
        endsAt: localIso(2026, 10, 23, 23, 59),
      }),
      ev({
        id: 'tomorrow-lesson',
        startsAt: localIso(2026, 10, 24, 8, 0),
        endsAt: localIso(2026, 10, 24, 8, 45),
      }),
    ]

    const agenda = dayAgenda(events, mondayMorning)
    expect(agenda.rows.map((r) => r.event.id)).toEqual([
      'all-day-note',
      'past-ready',
      'now-draft',
      'upcoming-none',
    ])
    expect(agenda.current?.event.id).toBe('now-draft')
    expect(agenda.current?.progress).toBe(44) // 20 / 45 min
    expect(agenda.current?.prep).toBe('draft')
    expect(agenda.next?.event.id).toBe('upcoming-none')
    expect(agenda.next?.startsInMinutes).toBe(70)
    expect(agenda.rows[1]?.state).toBe('past')
    expect(agenda.rows[3]?.state).toBe('upcoming') // current is active so upcoming isn't flagged 'next'
    expect(agenda.totalLessons).toBe(3)
    expect(agenda.left).toBe(2)
    expect(agenda.unprepared).toBe(1)
  })

  it('marks the first upcoming event as next when nothing is running now', () => {
    const beforeFirst = new Date(2026, 10, 23, 8, 0)
    const events: CalendarEventItem[] = [
      ev({
        id: 'l1',
        startsAt: localIso(2026, 10, 23, 8, 30),
        endsAt: localIso(2026, 10, 23, 9, 15),
      }),
      ev({
        id: 'l2',
        startsAt: localIso(2026, 10, 23, 10, 0),
        endsAt: localIso(2026, 10, 23, 10, 45),
      }),
    ]

    const agenda = dayAgenda(events, beforeFirst)
    expect(agenda.current).toBeNull()
    expect(agenda.next?.event.id).toBe('l1')
    expect(agenda.rows[0]?.state).toBe('next')
    expect(agenda.rows[0]?.startsInMinutes).toBe(30)
    expect(agenda.rows[1]?.state).toBe('upcoming')
    expect(agenda.unprepared).toBe(2)
  })

  it('returns null current and next once all lessons have ended', () => {
    const evening = new Date(2026, 10, 23, 18, 30)
    const events: CalendarEventItem[] = [
      ev({
        id: 'l1',
        startsAt: localIso(2026, 10, 23, 8, 30),
        endsAt: localIso(2026, 10, 23, 9, 15),
      }),
    ]
    const agenda = dayAgenda(events, evening)
    expect(agenda.current).toBeNull()
    expect(agenda.next).toBeNull()
    expect(agenda.left).toBe(0)
    expect(agenda.unprepared).toBe(0)
    expect(agenda.totalLessons).toBe(1)
  })
})

describe('weekStrip', () => {
  it('returns Mon–Sat when Sunday has no events, and normalizes mid-week input to Monday', () => {
    const wednesday = new Date(2026, 10, 25, 12, 0)
    const events: CalendarEventItem[] = [
      ev({
        id: 'mon-1',
        startsAt: localIso(2026, 10, 23, 9, 0),
        endsAt: localIso(2026, 10, 23, 9, 45),
        lessonPlan: { id: 'lp1', title: 'L1', reviewedAt: '2026-11-22T12:00:00Z' },
      }),
      ev({
        id: 'mon-meeting',
        type: 'MEETING',
        startsAt: localIso(2026, 10, 23, 14, 0),
        endsAt: localIso(2026, 10, 23, 15, 0),
      }),
      ev({
        id: 'thu-1',
        startsAt: localIso(2026, 10, 26, 10, 0),
        endsAt: localIso(2026, 10, 26, 10, 45),
        lessonPlan: { id: 'lp2', title: 'L2', reviewedAt: null },
      }),
      ev({
        id: 'thu-2',
        startsAt: localIso(2026, 10, 26, 8, 30),
        endsAt: localIso(2026, 10, 26, 9, 15),
      }),
    ]

    const strip = weekStrip(events, wednesday)
    expect(strip).toHaveLength(6)
    expect(strip[0]).toEqual({ date: '2026-11-23', dayOfWeek: 1, lessonCount: 1, preps: ['ready'] })
    expect(strip[3]).toEqual({ date: '2026-11-26', dayOfWeek: 4, lessonCount: 2, preps: ['none', 'draft'] })
    expect(strip[5]).toEqual({ date: '2026-11-28', dayOfWeek: 6, lessonCount: 0, preps: [] })
  })

  it('includes Sunday when Sunday has an event', () => {
    const monday = new Date(2026, 10, 23, 9, 0)
    const strip = weekStrip(
      [
        ev({
          id: 'sun-1',
          startsAt: localIso(2026, 10, 29, 11, 0),
          endsAt: localIso(2026, 10, 29, 11, 45),
        }),
      ],
      monday,
    )
    expect(strip).toHaveLength(7)
    expect(strip[6]).toEqual({ date: '2026-11-29', dayOfWeek: 7, lessonCount: 1, preps: ['none'] })
  })
})

describe('todayWeekQueryRange, nextDayFirstLesson, groupAttention, describeEventLines', () => {
  it('extends query range past tomorrow on Sunday', () => {
    const sunday = new Date(2026, 10, 29, 19, 0)
    const range = todayWeekQueryRange(sunday)
    expect(localDateKey(new Date(range.from))).toBe('2026-11-23')
    expect(Date.parse(range.to)).toBeGreaterThanOrEqual(new Date(2026, 11, 1, 0, 0).getTime())
  })

  it('finds the earliest lesson tomorrow', () => {
    const now = new Date(2026, 10, 23, 18, 0)
    const first = nextDayFirstLesson(
      [
        ev({ id: 't2', startsAt: localIso(2026, 10, 24, 10, 0), endsAt: localIso(2026, 10, 24, 10, 45) }),
        ev({ id: 't1', startsAt: localIso(2026, 10, 24, 8, 0), endsAt: localIso(2026, 10, 24, 8, 45) }),
      ],
      now,
    )
    expect(first?.id).toBe('t1')
  })

  it('groups attention students by classroom, linking 1 to student and 2+ to support, capped at 3', () => {
    const students: AttentionStudent[] = [
      { studentId: 's1', name: 'Ali', classroomId: 'c1', classroomName: '9-A', level: 'CRITICAL', composite: 90, reason: { kind: 'missing', count: 3 }, average: 52 },
      { studentId: 's2', name: 'Dilnoza', classroomId: 'c1', classroomName: '9-A', level: 'HIGH', composite: 82, reason: { kind: 'grades' }, average: 58 },
      { studentId: 's3', name: 'Timur', classroomId: 'c2', classroomName: '7-B', level: 'HIGH', composite: 78, reason: { kind: 'attendance', rate: 72 }, average: 64 },
      { studentId: 's4', name: 'Malika', classroomId: 'c3', classroomName: '8-V', level: 'HIGH', composite: 74, reason: { kind: 'work' }, average: 65 },
      { studentId: 's5', name: 'Jasur', classroomId: 'c4', classroomName: '10-A', level: 'HIGH', composite: 70, reason: null, average: 68 },
    ]

    const groups = groupAttention(students, 3)
    expect(groups).toHaveLength(3)
    expect(groups[0]?.href).toBe('/app/classes/c1/support')
    expect(groups[1]?.href).toBe('/app/students/s3?classroomId=c2')
    expect(groups[2]?.classroomId).toBe('c3')
  })

  it('extracts primary class label, subject, and topic cleanly', () => {
    const map = new Map([['c1', { id: 'c1', name: '9-A', subject: 'Mathematics' }]])
    expect(describeEventLines({ title: '9-A — Quadratic equations', classroomId: 'c1' }, map)).toEqual({
      primary: '9-A',
      topic: 'Quadratic equations',
      subject: 'Mathematics',
    })
    expect(describeEventLines({ title: '9-A', classroomId: 'c1' }, map)).toEqual({
      primary: '9-A',
      topic: null,
      subject: 'Mathematics',
    })
    expect(describeEventLines({ title: 'Staff meeting — Term planning', classroomId: null }, map)).toEqual({
      primary: 'Staff meeting',
      topic: 'Term planning',
      subject: null,
    })
  })
})
