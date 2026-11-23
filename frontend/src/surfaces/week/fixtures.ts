import type { GoogleCalendarStatus } from '@app/types'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { DashboardClassroom } from '@/components/dashboard/model'
import type { WeekView } from '@/lib/routes'

export type WeekPreviewState = 'week' | 'day' | 'month' | 'list' | 'empty' | 'setup' | 'slot'

export interface LinkableLesson {
  id: string
  title: string
  subject: string | null
  gradeLevel: string | null
  classroomId: string | null
  reviewedAt: string | null
}

/** Fixed Monday 2026-11-23 at 10:05 local time so screenshots and axe stay deterministic. */
export const PREVIEW_NOW = new Date(2026, 10, 23, 10, 5, 0, 0)
export const PREVIEW_DATE = '2026-11-23'

function atLocal(day: number, hour: number, minute = 0): string {
  return new Date(2026, 10, day, hour, minute, 0, 0).toISOString()
}

export const PREVIEW_CLASSROOMS: DashboardClassroom[] = [
  { id: 'c1', name: '9-A', subject: 'Algebra' },
  { id: 'c2', name: '7-B', subject: 'Physics' },
  { id: 'c3', name: '8-V', subject: 'Geometry' },
]

export const PREVIEW_LESSONS: LinkableLesson[] = [
  {
    id: 'lp-10',
    title: 'Triangle congruence',
    subject: 'Geometry',
    gradeLevel: '8',
    classroomId: 'c3',
    reviewedAt: '2026-11-20T12:00:00.000Z',
  },
  {
    id: 'lp-11',
    title: 'Quadratic inequalities',
    subject: 'Algebra',
    gradeLevel: '9',
    classroomId: 'c1',
    reviewedAt: null,
  },
  {
    id: 'lp-12',
    title: 'Newton laws of motion',
    subject: 'Physics',
    gradeLevel: '7',
    classroomId: 'c2',
    reviewedAt: '2026-11-18T10:00:00.000Z',
  },
]

export const PREVIEW_EVENTS: CalendarEventItem[] = [
  {
    id: 'ev-1',
    title: '9-A — Linear inequalities',
    description: 'Focus on graphing solution intervals on the number line.',
    location: 'Room 204',
    type: 'LESSON',
    startsAt: atLocal(23, 8, 30),
    endsAt: atLocal(23, 9, 15),
    allDay: false,
    categoryId: null,
    classroomId: 'c1',
    lessonPlanId: 'lp1',
    seriesId: 'ser-1',
    lessonPlan: { id: 'lp1', title: 'Linear inequalities', reviewedAt: '2026-11-22T17:00:00.000Z' },
  },
  {
    id: 'ev-2',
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
    seriesId: 'ser-2',
    lessonPlan: { id: 'lp2', title: 'Quadratic equations', reviewedAt: null },
  },
  {
    id: 'ev-3',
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
    seriesId: 'ser-3',
    lessonPlan: null,
  },
  {
    id: 'ev-4',
    title: 'Department check-in',
    description: 'Synced from staff calendar',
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
  {
    id: 'ev-5',
    title: '9-A — Systems of equations',
    description: null,
    location: 'Room 204',
    type: 'LESSON',
    startsAt: atLocal(24, 9, 0),
    endsAt: atLocal(24, 9, 45),
    allDay: false,
    categoryId: null,
    classroomId: 'c1',
    lessonPlanId: 'lp3',
    seriesId: 'ser-1',
    lessonPlan: { id: 'lp3', title: 'Systems of equations', reviewedAt: '2026-11-22T18:00:00.000Z' },
  },
  {
    id: 'ev-6',
    title: 'Parent conference prep',
    description: null,
    location: 'Room 102',
    type: 'MEETING',
    startsAt: atLocal(24, 9, 15),
    endsAt: atLocal(24, 10, 15),
    allDay: false,
    categoryId: null,
    classroomId: null,
    lessonPlanId: null,
    seriesId: null,
    lessonPlan: null,
  },
  {
    id: 'ev-7',
    title: '7-B — Mass and weight',
    description: null,
    location: 'Room 108',
    type: 'LESSON',
    startsAt: atLocal(25, 10, 0),
    endsAt: atLocal(25, 10, 45),
    allDay: false,
    categoryId: null,
    classroomId: 'c2',
    lessonPlanId: null,
    seriesId: 'ser-2',
    lessonPlan: null,
  },
  {
    id: 'ev-8',
    title: 'Lab notebook grading',
    description: null,
    location: null,
    type: 'PERSONAL',
    startsAt: atLocal(26, 15, 0),
    endsAt: atLocal(26, 16, 0),
    allDay: false,
    categoryId: null,
    classroomId: null,
    lessonPlanId: null,
    seriesId: null,
    lessonPlan: null,
  },
  {
    id: 'ev-9',
    title: '8-V — Similarity proofs',
    description: null,
    location: 'Room 301',
    type: 'LESSON',
    startsAt: atLocal(27, 11, 0),
    endsAt: atLocal(27, 11, 45),
    allDay: false,
    categoryId: null,
    classroomId: 'c3',
    lessonPlanId: 'lp4',
    seriesId: 'ser-3',
    lessonPlan: { id: 'lp4', title: 'Similarity proofs', reviewedAt: null },
  },
  {
    id: 'ev-10',
    title: '9-A — Weekly review',
    description: null,
    location: 'Room 204',
    type: 'LESSON',
    startsAt: atLocal(28, 9, 0),
    endsAt: atLocal(28, 9, 45),
    allDay: false,
    categoryId: null,
    classroomId: 'c1',
    lessonPlanId: 'lp5',
    seriesId: 'ser-1',
    lessonPlan: { id: 'lp5', title: 'Weekly review', reviewedAt: '2026-11-22T18:00:00.000Z' },
  },
]

export const PREVIEW_GOOGLE_STATUS: GoogleCalendarStatus = {
  configured: true,
  connected: true,
  integration: {
    id: 'int-google-1',
    provider: 'GOOGLE_CALENDAR',
    externalId: 'madina@maktab.uz',
    isConnected: true,
    lastSyncAt: new Date(2026, 10, 23, 9, 40, 0, 0).toISOString(),
    createdAt: new Date(2026, 9, 1, 9, 0, 0, 0).toISOString(),
    updatedAt: new Date(2026, 10, 23, 9, 40, 0, 0).toISOString(),
  },
}

export function previewInitialView(state: WeekPreviewState): WeekView {
  if (state === 'day') return 'day'
  if (state === 'month') return 'month'
  if (state === 'list') return 'list'
  return 'week'
}
