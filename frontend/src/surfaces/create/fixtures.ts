import type { Classroom } from '@app/types'
import type { CreateForm } from './create-request'
import type { DraftingPhase } from './parts/DraftingCard'

export type CreatePreviewState =
  | 'empty'
  | 'prefilled'
  | 'blank-kind'
  | 'drafting'
  | 'done'
  | 'failed'

export const FIXTURE_CLASSROOMS: Classroom[] = [
  {
    id: 'cls-9a',
    name: '9-A',
    subject: 'Algebra',
    gradeLevel: '9',
    archivedAt: null,
    studentCount: 28,
  },
  {
    id: 'cls-7b',
    name: '7-B',
    subject: 'Fizika',
    gradeLevel: '7',
    archivedAt: null,
    studentCount: 24,
  },
  {
    id: 'cls-10v',
    name: '10-V',
    subject: 'Ingliz tili',
    gradeLevel: '10',
    archivedAt: null,
    studentCount: 22,
  },
]

export const FIXTURE_TOPICS = [
  'Kvadrat tenglamalar',
  'Viyet teoremasi',
  'Diskriminant formulasi',
  'Ratsional tenglamalar',
]

export const FIXTURE_SUBJECTS = ['Algebra', 'Fizika', 'Geometriya', 'Ingliz tili']

export function fixtureForState(state: CreatePreviewState): {
  form: CreateForm
  topics: string[]
  phase: DraftingPhase
  progress?: number | undefined
  jobStatus?: 'queued' | 'active' | undefined
  generatedId?: string | null | undefined
  generatedTitle?: string | null | undefined
  fromLessonTitle?: string | undefined
} {
  const base: CreateForm = {
    kind: 'lesson',
    classroomId: null,
    eventId: null,
    fromId: null,
    topic: '',
    subject: '',
    grade: '',
    language: 'uz',
    durationMinutes: 45,
    notes: '',
    handoutKind: 'WORKSHEET',
  }

  switch (state) {
    case 'empty':
      return { form: base, topics: [], phase: 'idle' }
    case 'prefilled':
      return {
        form: {
          ...base,
          classroomId: 'cls-9a',
          eventId: 'evt-9a-mon',
          topic: 'Kvadrat tenglamalar',
          subject: 'Algebra',
          grade: '9',
          notes: 'Juftlikda ishlash uchun 3 ta amaliy masala qo‘shing.',
        },
        topics: FIXTURE_TOPICS,
        phase: 'idle',
      }
    case 'blank-kind':
      return {
        form: {
          ...base,
          kind: 'slides',
          classroomId: 'cls-9a',
          fromId: 'lp-1',
          topic: 'Kvadrat tenglamalar',
          subject: 'Algebra',
          grade: '9',
        },
        topics: FIXTURE_TOPICS,
        fromLessonTitle: 'Kvadrat tenglamalar',
        phase: 'idle',
      }
    case 'drafting':
      return {
        form: {
          ...base,
          classroomId: 'cls-9a',
          eventId: 'evt-9a-mon',
          topic: 'Kvadrat tenglamalar',
          subject: 'Algebra',
          grade: '9',
        },
        topics: FIXTURE_TOPICS,
        phase: 'drafting',
        progress: 62,
        jobStatus: 'active',
      }
    case 'done':
      return {
        form: {
          ...base,
          classroomId: 'cls-9a',
          topic: 'Kvadrat tenglamalar',
          subject: 'Algebra',
          grade: '9',
        },
        topics: FIXTURE_TOPICS,
        phase: 'done',
        generatedId: 'lp-demo-1',
        generatedTitle: 'Kvadrat tenglamalar: Diskriminant usuli',
      }
    case 'failed':
      return {
        form: {
          ...base,
          classroomId: 'cls-9a',
          topic: 'Kvadrat tenglamalar',
          subject: 'Algebra',
          grade: '9',
        },
        topics: FIXTURE_TOPICS,
        phase: 'failed',
      }
  }
}
