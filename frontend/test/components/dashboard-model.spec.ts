import { describe, expect, it } from 'vitest'
import type { RiskScore } from '@app/types'
import {
  buildAgenda,
  classroomLabel,
  dayRange,
  describeEvent,
  focusOf,
  localDayKey,
  pickAttention,
  reasonOf,
  type DashboardClassroom,
  type DashboardEvent,
} from '@/components/dashboard/model'
import { initialsOf } from '@/lib/initials'

const at = (h: number, m = 0) => new Date(2026, 8, 10, h, m).toISOString()
const ms = (h: number, m = 0) => new Date(2026, 8, 10, h, m).getTime()

function event(id: string, from: [number, number], to: [number, number], extra: Partial<DashboardEvent> = {}): DashboardEvent {
  return {
    id,
    title: id,
    startsAt: at(...from),
    endsAt: at(...to),
    allDay: false,
    location: null,
    type: 'LESSON',
    classroomId: null,
    ...extra,
  }
}

const rooms = new Map<string, DashboardClassroom>([
  ['c1', { id: 'c1', name: '9-A', subject: 'Algebra' }],
  ['c2', { id: 'c2', name: 'Matematika 7-A', subject: 'Matematika' }],
])

describe('the day', () => {
  it('keys and bounds the local calendar day', () => {
    expect(localDayKey(ms(0, 5))).toBe('2026-09-10')
    const range = dayRange('2026-09-10')
    expect(new Date(range.from).getTime()).toBe(new Date(2026, 8, 10).getTime())
    expect(new Date(range.to).getTime()).toBe(new Date(2026, 8, 11).getTime())
  })
})

describe('describeEvent', () => {
  it('splits a "class — topic" title at the dash', () => {
    expect(describeEvent({ title: 'Matematika 7-A — Kasrlar', classroomId: null }, rooms)).toEqual({
      heading: 'Matematika 7-A',
      topic: 'Kasrlar',
    })
  })

  it('does not break on a middot, which joins class and subject', () => {
    expect(describeEvent({ title: '9-A · Algebra', classroomId: null }, rooms)).toEqual({
      heading: '9-A · Algebra',
      topic: null,
    })
  })

  it('takes the class from a linked classroom and keeps the topic', () => {
    expect(describeEvent({ title: '9-A — Kvadrat tenglamalar', classroomId: 'c1' }, rooms)).toEqual({
      heading: '9-A • Algebra',
      topic: 'Kvadrat tenglamalar',
    })
    expect(describeEvent({ title: 'Kvadrat tenglamalar', classroomId: 'c1' }, rooms)).toEqual({
      heading: '9-A • Algebra',
      topic: 'Kvadrat tenglamalar',
    })
  })

  it('never repeats the class as its own topic', () => {
    expect(describeEvent({ title: '9-A', classroomId: 'c1' }, rooms).topic).toBeNull()
  })

  it('leaves the subject off when the class name already says it', () => {
    expect(classroomLabel(rooms.get('c2')!)).toBe('Matematika 7-A')
  })
})

describe('buildAgenda', () => {
  const day = [
    event('late', [13, 0], [13, 45]),
    event('early', [8, 0], [8, 45]),
    event('mid', [9, 0], [9, 45]),
    event('noon', [11, 0], [11, 45]),
  ]

  it('orders the day and marks exactly one entry as next', () => {
    const agenda = buildAgenda(day, rooms, ms(8, 50))
    expect(agenda.map((item) => item.id)).toEqual(['early', 'mid', 'noon', 'late'])
    expect(agenda.map((item) => item.state)).toEqual(['done', 'next', 'later', 'later'])
    expect(focusOf(agenda)?.id).toBe('mid')
  })

  it('gives the focus to a lesson under way instead of the next one', () => {
    const agenda = buildAgenda(day, rooms, ms(9, 20))
    expect(agenda.map((item) => item.state)).toEqual(['done', 'now', 'later', 'later'])
    expect(focusOf(agenda)?.id).toBe('mid')
  })

  it('has no focus once the day is over', () => {
    const agenda = buildAgenda(day, rooms, ms(18))
    expect(agenda.every((item) => item.state === 'done')).toBe(true)
    expect(focusOf(agenda)).toBeNull()
  })

  it('puts all-day entries first and never makes them the focus', () => {
    const agenda = buildAgenda(
      [...day, event('holiday', [0, 0], [23, 59], { allDay: true })],
      rooms,
      ms(8, 50),
    )
    expect(agenda[0]?.id).toBe('holiday')
    expect(agenda[0]?.state).toBe('later')
    expect(focusOf(agenda)?.id).toBe('mid')
  })
})

function score(overrides: Partial<RiskScore> & Pick<RiskScore, 'studentId' | 'composite'>): RiskScore {
  const level = overrides.composite >= 70 ? 'CRITICAL' : overrides.composite >= 50 ? 'HIGH' : overrides.composite >= 30 ? 'MEDIUM' : 'LOW'
  return {
    id: `${overrides.studentId}-${overrides.computedAt ?? 'x'}`,
    classroomId: 'c1',
    studentName: overrides.studentId,
    score: overrides.composite,
    level,
    riskLevel: level,
    gradeTrendScore: 0,
    missingWorkScore: 0,
    attendanceScore: 0,
    recentPerformanceScore: 0,
    aiPredictionScore: 0,
    factors: {},
    computedAt: '2026-09-10T08:00:00.000Z',
    ...overrides,
  }
}

describe('pickAttention', () => {
  it('uses each student’s latest score, so an improved student drops off', () => {
    const picked = pickAttention(
      [
        score({ studentId: 'a', composite: 72, computedAt: '2026-09-01T08:00:00.000Z' }),
        score({ studentId: 'a', composite: 20, computedAt: '2026-09-09T08:00:00.000Z' }),
        score({ studentId: 'b', composite: 55 }),
      ],
      rooms,
    )
    expect(picked.map((student) => student.studentId)).toEqual(['b'])
  })

  it('lists a student once, in the class where their risk is highest', () => {
    const picked = pickAttention(
      [
        score({ studentId: 'a', composite: 52, classroomId: 'c1' }),
        score({ studentId: 'a', composite: 78, classroomId: 'c2' }),
        score({ studentId: 'b', composite: 60, classroomId: 'c1' }),
      ],
      rooms,
    )
    expect(picked.map((student) => [student.studentId, student.classroomName])).toEqual([
      ['a', 'Matematika 7-A'],
      ['b', '9-A'],
    ])
  })

  it('keeps only HIGH and CRITICAL, and carries the recent average', () => {
    const picked = pickAttention(
      [
        score({ studentId: 'low', composite: 40 }),
        score({ studentId: 'hi', composite: 58, factors: { recentPerformance: { average: 41.6 } } }),
      ],
      rooms,
    )
    expect(picked).toHaveLength(1)
    expect(picked[0]?.average).toBe(42)
  })
})

describe('reasonOf', () => {
  it('names the factor closest to its own ceiling', () => {
    // 20/25 missing work outranks 20/30 grade trend.
    expect(
      reasonOf(
        score({
          studentId: 'a',
          composite: 60,
          gradeTrendScore: 20,
          missingWorkScore: 20,
          factors: { missingWork: { count: 3 } },
        }),
      ),
    ).toEqual({ kind: 'missing', count: 3 })
  })

  it('reports attendance as a rounded rate', () => {
    expect(
      reasonOf(
        score({
          studentId: 'a',
          composite: 55,
          attendanceScore: 20,
          factors: { attendance: { attendanceRate: 71.4 } },
        }),
      ),
    ).toEqual({ kind: 'attendance', rate: 71 })
  })

  it('says nothing when no factor contributed', () => {
    expect(reasonOf(score({ studentId: 'a', composite: 50 }))).toBeNull()
  })
})

describe('initialsOf', () => {
  it('takes first and last names', () => {
    expect(initialsOf('Sardor Abrorov')).toBe('SA')
    expect(initialsOf('Dilnoza Karim qizi Nurmatova')).toBe('DN')
    expect(initialsOf('Madina')).toBe('M')
    expect(initialsOf('  ')).toBe('')
  })
})

describe('formatLongDate', () => {
  it('spells Uzbek out exactly as full ICU does, so no browser falls back to a raw pattern', async () => {
    const { formatLongDate } = await import('@/lib/dates')
    const date = new Date(2026, 8, 10)
    expect(formatLongDate(date, 'uz')).toBe('payshanba, 10-sentabr')
    expect(formatLongDate(new Date(2026, 0, 4), 'uz')).toBe('yakshanba, 4-yanvar')
    expect(formatLongDate(date, 'en')).toBe('Thursday, September 10')
  })
})
