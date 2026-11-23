import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { AttentionStudent, DashboardClassroom } from '@/components/dashboard/model'
import { routes } from '@/lib/routes'
import type { TodayContentProps } from './TodayContent'
import type { TodayDraft } from './today-model'

export type TodayPreviewState = 'default' | 'evening' | 'first-run' | 'loading'

function atLocal(day: number, hour: number, minute = 0): string {
  return new Date(2026, 10, day, hour, minute, 0, 0).toISOString()
}

const CLASSROOMS: DashboardClassroom[] = [
  { id: 'c1', name: '9-A', subject: 'Algebra' },
  { id: 'c2', name: '7-B', subject: 'Physics' },
  { id: 'c3', name: '8-V', subject: 'Geometry' },
]

const EVENTS: CalendarEventItem[] = [
  {
    id: 'e1',
    title: '9-A — Linear inequalities',
    description: null,
    location: 'Room 204',
    type: 'LESSON',
    startsAt: atLocal(23, 8, 30),
    endsAt: atLocal(23, 9, 15),
    allDay: false,
    categoryId: null,
    classroomId: 'c1',
    lessonPlanId: 'lp1',
    seriesId: 's1',
    lessonPlan: { id: 'lp1', title: 'Linear inequalities', reviewedAt: '2026-11-22T17:00:00.000Z' },
  },
  {
    id: 'e2',
    title: '7-B — Quadratic equations',
    description: null,
    location: 'Room 108',
    type: 'LESSON',
    startsAt: atLocal(23, 9, 45),
    endsAt: atLocal(23, 10, 30),
    allDay: false,
    categoryId: null,
    classroomId: 'c2',
    lessonPlanId: 'lp2',
    seriesId: 's2',
    lessonPlan: { id: 'lp2', title: 'Quadratic equations', reviewedAt: null },
  },
  {
    id: 'e3',
    title: '8-V — Triangle congruence',
    description: null,
    location: 'Room 301',
    type: 'LESSON',
    startsAt: atLocal(23, 11, 15),
    endsAt: atLocal(23, 12, 0),
    allDay: false,
    categoryId: null,
    classroomId: 'c3',
    lessonPlanId: null,
    seriesId: 's3',
    lessonPlan: null,
  },
  {
    id: 'e4',
    title: 'Department check-in',
    description: null,
    location: 'Staff room',
    type: 'GOOGLE',
    startsAt: atLocal(23, 14, 0),
    endsAt: atLocal(23, 14, 45),
    allDay: false,
    categoryId: null,
    classroomId: null,
    lessonPlanId: null,
    seriesId: null,
    lessonPlan: null,
  },
  // Rest of the teaching week (Tue–Sat) for the WeekStrip
  {
    id: 'e5',
    title: '9-A — Systems of equations',
    description: null,
    location: 'Room 204',
    type: 'LESSON',
    startsAt: atLocal(24, 8, 0),
    endsAt: atLocal(24, 8, 45),
    allDay: false,
    categoryId: null,
    classroomId: 'c1',
    lessonPlanId: 'lp3',
    seriesId: 's1',
    lessonPlan: { id: 'lp3', title: 'Systems of equations', reviewedAt: '2026-11-22T18:00:00.000Z' },
  },
  {
    id: 'e6',
    title: '7-B — Mass and weight',
    description: null,
    location: 'Room 108',
    type: 'LESSON',
    startsAt: atLocal(24, 10, 0),
    endsAt: atLocal(24, 10, 45),
    allDay: false,
    categoryId: null,
    classroomId: 'c2',
    lessonPlanId: null,
    seriesId: 's2',
    lessonPlan: null,
  },
  {
    id: 'e7',
    title: '8-V — Similarity proofs',
    description: null,
    location: 'Room 301',
    type: 'LESSON',
    startsAt: atLocal(25, 9, 0),
    endsAt: atLocal(25, 9, 45),
    allDay: false,
    categoryId: null,
    classroomId: 'c3',
    lessonPlanId: 'lp4',
    seriesId: 's3',
    lessonPlan: { id: 'lp4', title: 'Similarity proofs', reviewedAt: null },
  },
  {
    id: 'e8',
    title: '9-A — Graphing parabolas',
    description: null,
    location: 'Room 204',
    type: 'LESSON',
    startsAt: atLocal(26, 8, 30),
    endsAt: atLocal(26, 9, 15),
    allDay: false,
    categoryId: null,
    classroomId: 'c1',
    lessonPlanId: 'lp5',
    seriesId: 's1',
    lessonPlan: { id: 'lp5', title: 'Graphing parabolas', reviewedAt: '2026-11-22T18:00:00.000Z' },
  },
  {
    id: 'e9',
    title: '7-B — Lab: density',
    description: null,
    location: 'Lab 2',
    type: 'LESSON',
    startsAt: atLocal(27, 11, 0),
    endsAt: atLocal(27, 11, 45),
    allDay: false,
    categoryId: null,
    classroomId: 'c2',
    lessonPlanId: null,
    seriesId: null,
    lessonPlan: null,
  },
  {
    id: 'e10',
    title: '9-A — Weekly review',
    description: null,
    location: 'Room 204',
    type: 'LESSON',
    startsAt: atLocal(28, 9, 45),
    endsAt: atLocal(28, 10, 30),
    allDay: false,
    categoryId: null,
    classroomId: 'c1',
    lessonPlanId: 'lp6',
    seriesId: null,
    lessonPlan: { id: 'lp6', title: 'Weekly review', reviewedAt: null },
  },
]

const ATTENTION: AttentionStudent[] = [
  {
    studentId: 's1',
    name: 'Malika Yusupova',
    classroomId: 'c1',
    classroomName: '9-A',
    level: 'CRITICAL',
    composite: 88,
    reason: { kind: 'missing', count: 3 },
    average: 54,
  },
  {
    studentId: 's2',
    name: 'Timur Alimov',
    classroomId: 'c1',
    classroomName: '9-A',
    level: 'HIGH',
    composite: 79,
    reason: { kind: 'grades' },
    average: 61,
  },
  {
    studentId: 's3',
    name: 'Dilnoza Karimova',
    classroomId: 'c2',
    classroomName: '7-B',
    level: 'HIGH',
    composite: 74,
    reason: { kind: 'attendance', rate: 76 },
    average: 68,
  },
]

export const TODAY_FIXTURE_DRAFTS: TodayDraft[] = [
  {
    id: 'lp2',
    kind: 'lesson',
    libraryType: 'LESSON_PLAN',
    title: 'Quadratic equations',
    meta: 'Algebra · Grade 9',
    updatedAt: atLocal(23, 8, 10),
    isFavorite: true,
    href: routes.doc('lesson', 'lp2'),
  },
  {
    id: 'sl1',
    kind: 'slides',
    libraryType: 'PRESENTATION',
    title: 'Force and motion',
    meta: 'Physics · Grade 7',
    updatedAt: atLocal(22, 16, 40),
    isFavorite: false,
    href: routes.doc('slides', 'sl1'),
  },
  {
    id: 'qz1',
    kind: 'quiz',
    libraryType: 'QUIZ',
    title: 'Triangle congruence check',
    meta: 'Geometry · Grade 8',
    updatedAt: atLocal(21, 14, 20),
    isFavorite: false,
    href: routes.doc('quiz', 'qz1'),
  },
]

const NOOP = () => {}

export function todayFixtureProps(
  state: TodayPreviewState,
): Omit<TodayContentProps, 'onAsk' | 'onToggleFavorite'> {
  if (state === 'loading') {
    return {
      firstName: 'Madina',
      now: null,
      schedule: { status: 'loading', events: [] },
      classrooms: { status: 'loading', items: [] },
      attention: { status: 'loading', students: [] },
      drafts: { status: 'loading', items: [] },
      onRetry: { schedule: NOOP, attention: NOOP, drafts: NOOP },
    }
  }

  if (state === 'first-run') {
    return {
      firstName: 'Madina',
      now: new Date(2026, 10, 23, 10, 5),
      welcome: true,
      schedule: { status: 'ready', events: [] },
      classrooms: { status: 'ready', items: [] },
      attention: { status: 'ready', students: [] },
      drafts: { status: 'ready', items: [] },
      onRetry: { schedule: NOOP, attention: NOOP, drafts: NOOP },
    }
  }

  if (state === 'evening') {
    return {
      firstName: 'Madina',
      now: new Date(2026, 10, 23, 18, 30),
      schedule: { status: 'ready', events: EVENTS },
      classrooms: { status: 'ready', items: CLASSROOMS },
      attention: { status: 'ready', students: ATTENTION },
      drafts: { status: 'ready', items: TODAY_FIXTURE_DRAFTS },
      onRetry: { schedule: NOOP, attention: NOOP, drafts: NOOP },
    }
  }

  return {
    firstName: 'Madina',
    now: new Date(2026, 10, 23, 10, 5),
    schedule: { status: 'ready', events: EVENTS },
    classrooms: { status: 'ready', items: CLASSROOMS },
    attention: { status: 'ready', students: ATTENTION },
    drafts: { status: 'ready', items: TODAY_FIXTURE_DRAFTS },
    onRetry: { schedule: NOOP, attention: NOOP, drafts: NOOP },
  }
}
