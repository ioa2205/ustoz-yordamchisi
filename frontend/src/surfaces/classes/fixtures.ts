import type { Classroom, Intervention } from '@app/types'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { ClassCoverData } from './parts/ClassCover'
import type { TrendPoint } from './classes-model'
import type { OverviewLessonItem, OverviewRecapItem } from './overview/parts/RecentLessons'

export type ClassesPreviewState = 'default' | 'empty' | 'archived'
export type ClassPreviewState = 'default' | 'new-class' | 'loading'

export const PREVIEW_NOW = new Date(2026, 10, 23, 10, 15, 0, 0)

function atLocal(day: number, hour: number, minute = 0): string {
  return new Date(2026, 10, day, hour, minute, 0, 0).toISOString()
}

export const PREVIEW_CLASSROOMS: Classroom[] = [
  {
    id: 'cls-9a',
    name: '9-A',
    subject: 'Algebra',
    gradeLevel: '9',
    academicYear: '2026–2027',
    archivedAt: null,
    isArchived: false,
    studentCount: 28,
  },
  {
    id: 'cls-7b',
    name: '7-B',
    subject: 'Physics',
    gradeLevel: '7',
    academicYear: '2026–2027',
    archivedAt: null,
    isArchived: false,
    studentCount: 24,
  },
  {
    id: 'cls-8v',
    name: '8-V',
    subject: 'Geometry',
    gradeLevel: '8',
    academicYear: '2026–2027',
    archivedAt: null,
    isArchived: false,
    studentCount: 26,
  },
]

export const PREVIEW_ARCHIVED_CLASSROOMS: Classroom[] = [
  {
    id: 'cls-11a-old',
    name: '11-A',
    subject: 'Calculus',
    gradeLevel: '11',
    academicYear: '2025–2026',
    archivedAt: '2026-06-05T10:00:00.000Z',
    isArchived: true,
    studentCount: 25,
  },
]

export const PREVIEW_CLASS_COVERS: ClassCoverData[] = [
  {
    classroom: PREVIEW_CLASSROOMS[0]!,
    studentCount: 28,
    nextLessonLabel: 'Today, 11:15',
    attendanceToday: { present: 26, total: 28 },
    sparkline: [72, 76, 74, 81, 84],
    suggestedCount: 2,
    isArchived: false,
  },
  {
    classroom: PREVIEW_CLASSROOMS[1]!,
    studentCount: 24,
    nextLessonLabel: 'Tomorrow, 09:00',
    attendanceToday: { present: 23, total: 24 },
    sparkline: [68, 70, 73, 75],
    suggestedCount: 0,
    isArchived: false,
  },
  {
    classroom: PREVIEW_CLASSROOMS[2]!,
    studentCount: 26,
    nextLessonLabel: 'Wednesday, 10:00',
    attendanceToday: null,
    sparkline: [78, 79, 82, 80, 85],
    suggestedCount: 1,
    isArchived: false,
  },
]

export const PREVIEW_ARCHIVED_COVERS: ClassCoverData[] = [
  {
    classroom: PREVIEW_ARCHIVED_CLASSROOMS[0]!,
    studentCount: 25,
    nextLessonLabel: null,
    attendanceToday: null,
    sparkline: [75, 79, 83, 88],
    suggestedCount: 0,
    isArchived: true,
  },
]

export const PREVIEW_NEXT_EVENT: CalendarEventItem = {
  id: 'ev-9a-next',
  title: '9-A — Quadratic inequalities',
  description: null,
  location: 'Room 204',
  type: 'LESSON',
  startsAt: atLocal(23, 11, 15),
  endsAt: atLocal(23, 12, 0),
  allDay: false,
  categoryId: null,
  classroomId: 'cls-9a',
  lessonPlanId: 'lp-9a-draft',
  seriesId: 'ser-9a',
  lessonPlan: {
    id: 'lp-9a-draft',
    title: 'Quadratic inequalities',
    reviewedAt: null,
  },
}

export const PREVIEW_TREND_POINTS: TrendPoint[] = [
  { assignmentId: 'a1', title: 'HW 1 · Linear systems', date: '2026-10-12T10:00:00.000Z', avgPct: 72, gradedCount: 27 },
  { assignmentId: 'a2', title: 'Quiz · Factoring', date: '2026-10-21T10:00:00.000Z', avgPct: 76, gradedCount: 28 },
  { assignmentId: 'a3', title: 'HW 2 · Roots', date: '2026-11-04T10:00:00.000Z', avgPct: 74, gradedCount: 26 },
  { assignmentId: 'a4', title: 'Unit test · Quadratics', date: '2026-11-14T10:00:00.000Z', avgPct: 81, gradedCount: 28 },
  { assignmentId: 'a5', title: 'Classwork · Intervals', date: '2026-11-20T10:00:00.000Z', avgPct: 84, gradedCount: 27 },
]

export const PREVIEW_RECENT_LESSONS: OverviewLessonItem[] = [
  {
    id: 'lp-9a-draft',
    title: 'Quadratic inequalities',
    updatedAt: '2026-11-23T08:15:00.000Z',
    isDraft: true,
  },
  {
    id: 'lp-9a-ready',
    title: 'Solving quadratic equations by factoring',
    updatedAt: '2026-11-20T14:00:00.000Z',
    isDraft: false,
  },
  {
    id: 'lp-9a-prev',
    title: 'Discriminant and roots',
    updatedAt: '2026-11-17T12:30:00.000Z',
    isDraft: false,
  },
]

export const PREVIEW_RECENT_RECAPS: OverviewRecapItem[] = [
  {
    id: 'recap-9a-1',
    title: '9-A Algebra — Factoring practice',
    startedAt: '2026-11-20T09:00:00.000Z',
    durationMin: 43,
  },
]

export const PREVIEW_SUGGESTIONS: Intervention[] = [
  {
    id: 'int-1',
    classroomId: 'cls-9a',
    studentId: 'stu-3',
    studentName: 'Timur Sokolov',
    type: 'EXTRA_PRACTICE',
    status: 'SUGGESTED',
    title: '10-minute guided practice on factoring signs',
    description: null,
    aiRationale: 'Missed last two quizzes on quadratic roots.',
    effectivenessRating: null,
    startedAt: null,
    completedAt: null,
    createdAt: '2026-11-22T15:00:00.000Z',
    updatedAt: '2026-11-22T15:00:00.000Z',
    notes: [],
  },
  {
    id: 'int-2',
    classroomId: 'cls-9a',
    studentId: 'stu-5',
    studentName: 'Dilnoza Rustamova',
    type: 'PARENT_CONTACT',
    status: 'SUGGESTED',
    title: 'Check in with parents after 3 absences',
    description: null,
    aiRationale: 'Attendance dropped to 74% over the past two weeks.',
    effectivenessRating: null,
    startedAt: null,
    completedAt: null,
    createdAt: '2026-11-22T16:00:00.000Z',
    updatedAt: '2026-11-22T16:00:00.000Z',
    notes: [],
  },
]
