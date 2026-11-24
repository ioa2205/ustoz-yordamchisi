import { describe, expect, it } from 'vitest'
import type { Assignment, CalendarEventItem, Grade, Student } from '@app/types'
import {
  ATTENDANCE_KEYS,
  attendanceStatusForKey,
  columnAverage,
  countAttendance,
  lessonDatePicks,
  moveCell,
  parseScore,
} from '@/surfaces/journal/journal-keys'

describe('ATTENDANCE_KEYS', () => {
  it('maps 1–4 to the four attendance statuses', () => {
    expect(ATTENDANCE_KEYS).toEqual({
      '1': 'PRESENT',
      '2': 'LATE',
      '3': 'ABSENT',
      '4': 'EXCUSED',
    })
    expect(attendanceStatusForKey('1')).toBe('PRESENT')
    expect(attendanceStatusForKey('2')).toBe('LATE')
    expect(attendanceStatusForKey('3')).toBe('ABSENT')
    expect(attendanceStatusForKey('4')).toBe('EXCUSED')
    expect(attendanceStatusForKey('0')).toBeNull()
    expect(attendanceStatusForKey('5')).toBeNull()
    expect(attendanceStatusForKey('a')).toBeNull()
  })
})

describe('parseScore', () => {
  it('returns null on empty or whitespace input', () => {
    expect(parseScore('', 100)).toBeNull()
    expect(parseScore('   ', 100)).toBeNull()
  })

  it('accepts integers and rounds decimals within [0, maxScore]', () => {
    expect(parseScore('0', 100)).toBe(0)
    expect(parseScore('100', 100)).toBe(100)
    expect(parseScore(' 18 ', 20)).toBe(18)
    expect(parseScore('85.4', 100)).toBe(85)
    expect(parseScore('85.6', 100)).toBe(86)
  })

  it('returns invalid for negative, above maxScore, or non-numeric input', () => {
    expect(parseScore('-1', 100)).toBe('invalid')
    expect(parseScore('-0.1', 100)).toBe('invalid')
    expect(parseScore('101', 100)).toBe('invalid')
    expect(parseScore('20.1', 20)).toBe('invalid')
    expect(parseScore('abc', 100)).toBe('invalid')
    expect(parseScore('NaN', 100)).toBe('invalid')
    expect(parseScore('Infinity', 100)).toBe('invalid')
  })
})

describe('moveCell', () => {
  const size = { rows: 4, cols: 3 }

  it('moves in all four arrow directions and Enter moves down', () => {
    expect(moveCell({ row: 1, col: 1 }, 'ArrowUp', size)).toEqual({ row: 0, col: 1 })
    expect(moveCell({ row: 1, col: 1 }, 'ArrowDown', size)).toEqual({ row: 2, col: 1 })
    expect(moveCell({ row: 1, col: 1 }, 'Enter', size)).toEqual({ row: 2, col: 1 })
    expect(moveCell({ row: 1, col: 1 }, 'ArrowLeft', size)).toEqual({ row: 1, col: 0 })
    expect(moveCell({ row: 1, col: 1 }, 'ArrowRight', size)).toEqual({ row: 1, col: 2 })
  })

  it('clamps at top-left and bottom-right edges', () => {
    expect(moveCell({ row: 0, col: 0 }, 'ArrowUp', size)).toEqual({ row: 0, col: 0 })
    expect(moveCell({ row: 0, col: 0 }, 'ArrowLeft', size)).toEqual({ row: 0, col: 0 })
    expect(moveCell({ row: 3, col: 2 }, 'ArrowDown', size)).toEqual({ row: 3, col: 2 })
    expect(moveCell({ row: 3, col: 2 }, 'Enter', size)).toEqual({ row: 3, col: 2 })
    expect(moveCell({ row: 3, col: 2 }, 'ArrowRight', size)).toEqual({ row: 3, col: 2 })
  })

  it('handles empty grid gracefully', () => {
    expect(moveCell({ row: 2, col: 1 }, 'ArrowDown', { rows: 0, cols: 3 })).toEqual({ row: 0, col: 0 })
  })
})

describe('countAttendance', () => {
  it('tallies all statuses and marked count', () => {
    expect(
      countAttendance([
        { status: 'PRESENT' },
        { status: 'PRESENT' },
        { status: 'LATE' },
        { status: 'ABSENT' },
        { status: 'EXCUSED' },
        { status: null },
      ]),
    ).toEqual({
      PRESENT: 2,
      LATE: 1,
      ABSENT: 1,
      EXCUSED: 1,
      marked: 5,
      total: 6,
    })
  })
})

describe('columnAverage', () => {
  const students: Student[] = [
    { id: 's1', fullName: 'Ali' },
    { id: 's2', fullName: 'Madina' },
    { id: 's3', fullName: 'Timur' },
  ]
  const assignment: Assignment = {
    id: 'a1',
    classroomId: 'c1',
    topicId: null,
    categoryId: null,
    title: 'Quiz',
    description: null,
    type: 'QUIZ',
    maxScore: 20,
    assignedAt: null,
    dueAt: null,
    isPublished: true,
    standardIds: [],
    createdAt: '',
    updatedAt: '',
  }

  it('computes score average and percentage over graded students only', () => {
    const map = new Map<string, Grade>([
      ['a1:s1', { id: 'g1', assignmentId: 'a1', studentId: 's1', score: 18, feedback: null, createdAt: '', updatedAt: '' }],
      ['a1:s2', { id: 'g2', assignmentId: 'a1', studentId: 's2', score: 14, feedback: null, createdAt: '', updatedAt: '' }],
      ['a1:s3', { id: 'g3', assignmentId: 'a1', studentId: 's3', score: null, feedback: null, createdAt: '', updatedAt: '' }],
    ])
    expect(columnAverage(assignment.id, assignment.maxScore, students, map)).toEqual({
      avgScore: 16,
      avgPct: 80,
      count: 2,
    })
  })

  it('returns null when no scores exist', () => {
    expect(columnAverage(assignment.id, assignment.maxScore, students, new Map())).toBeNull()
  })
})

describe('lessonDatePicks', () => {
  function makeEvent(id: string, startsAt: string, type: CalendarEventItem['type'] = 'LESSON', classroomId: string | null = 'c1'): CalendarEventItem {
    return {
      id,
      title: 'Algebra',
      description: null,
      location: null,
      type,
      startsAt,
      endsAt: startsAt,
      allDay: false,
      categoryId: null,
      classroomId,
      lessonPlanId: null,
      seriesId: null,
      lessonPlan: null,
    }
  }

  it('filters to classroom LESSON events, deduplicates by local date, and caps at max', () => {
    const events: CalendarEventItem[] = [
      makeEvent('1', '2026-11-16T09:00:00'),
      makeEvent('2', '2026-11-18T10:30:00'),
      makeEvent('3', '2026-11-18T14:00:00'), // duplicate date
      makeEvent('4', '2026-11-20T09:00:00', 'MEETING', 'c1'), // non-lesson ignored
      makeEvent('5', '2026-11-21T09:00:00', 'LESSON', 'c2'), // other class ignored
      makeEvent('6', '2026-11-23T09:00:00'),
      makeEvent('7', '2026-11-25T09:00:00'),
      makeEvent('8', '2026-11-27T09:00:00'),
      makeEvent('9', '2026-11-30T09:00:00'),
      makeEvent('10', '2026-12-02T09:00:00'),
    ]
    const picks = lessonDatePicks(events, 'c1', '2026-11-25', 4)
    expect(picks).toHaveLength(4)
    expect(picks.map((p) => p.date)).toEqual(['2026-11-23', '2026-11-25', '2026-11-27', '2026-11-30'])
    expect(picks[0]?.time).toBe('09:00')
  })
})
