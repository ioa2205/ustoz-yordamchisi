import type { Assignment, GradeCategory, SyllabusUnit } from '@app/types'
import type { PlanLessonLink } from './plan-model'

export type PlanPreviewState = 'default' | 'empty'

export const PREVIEW_UNITS: SyllabusUnit[] = [
  {
    id: 'unit-1',
    classroomId: 'cls-9a',
    title: 'Quadratic equations & factoring',
    description: 'Solving quadratics by factoring, completing the square, and the discriminant.',
    order: 0,
    topics: [
      {
        id: 'topic-1',
        unitId: 'unit-1',
        title: 'Factoring trinomials',
        description: 'Splitting the middle term and recognising special products.',
        order: 0,
      },
      {
        id: 'topic-2',
        unitId: 'unit-1',
        title: 'The discriminant and roots',
        description: 'Counting real solutions before solving.',
        order: 1,
      },
      {
        id: 'topic-3',
        unitId: 'unit-1',
        title: 'Word problems with quadratics',
        description: null,
        order: 2,
      },
    ],
  },
  {
    id: 'unit-2',
    classroomId: 'cls-9a',
    title: 'Quadratic functions & graphs',
    description: 'Parabolas, vertex form, and transformations.',
    order: 1,
    topics: [
      {
        id: 'topic-4',
        unitId: 'unit-2',
        title: 'Vertex and axis of symmetry',
        description: null,
        order: 0,
      },
      {
        id: 'topic-5',
        unitId: 'unit-2',
        title: 'Graphing from standard form',
        description: null,
        order: 1,
      },
    ],
  },
]

export const PREVIEW_PLAN_ASSIGNMENTS: Assignment[] = [
  {
    id: 'asg-1',
    classroomId: 'cls-9a',
    topicId: 'topic-1',
    categoryId: 'cat-hw',
    title: 'Practice sheet · Factoring trinomials',
    description: 'Problems 1–12 on page 48.',
    type: 'HOMEWORK',
    maxScore: 20,
    assignedAt: '2026-11-16T09:00:00.000Z',
    dueAt: '2026-11-25T17:00:00.000Z',
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-16T09:00:00.000Z',
    updatedAt: '2026-11-16T09:00:00.000Z',
  },
  {
    id: 'asg-2',
    classroomId: 'cls-9a',
    topicId: 'topic-2',
    categoryId: 'cat-quiz',
    title: '10-minute exit quiz · Discriminant',
    description: null,
    type: 'QUIZ',
    maxScore: 15,
    assignedAt: '2026-11-19T09:00:00.000Z',
    dueAt: '2026-11-26T17:00:00.000Z',
    isPublished: false,
    standardIds: [],
    createdAt: '2026-11-19T09:00:00.000Z',
    updatedAt: '2026-11-19T09:00:00.000Z',
  },
  {
    id: 'asg-3',
    classroomId: 'cls-9a',
    topicId: 'topic-4',
    categoryId: 'cat-cw',
    title: 'Vertex form sketching task',
    description: null,
    type: 'CLASSWORK',
    maxScore: 10,
    assignedAt: '2026-11-21T09:00:00.000Z',
    dueAt: null,
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-21T09:00:00.000Z',
    updatedAt: '2026-11-21T09:00:00.000Z',
  },
  {
    id: 'asg-unlinked-1',
    classroomId: 'cls-9a',
    topicId: null,
    categoryId: 'cat-test',
    title: 'Midterm diagnostic check',
    description: 'Covers chapters 1–3.',
    type: 'TEST',
    maxScore: 100,
    assignedAt: '2026-11-12T09:00:00.000Z',
    dueAt: '2026-11-28T17:00:00.000Z',
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-12T09:00:00.000Z',
    updatedAt: '2026-11-12T09:00:00.000Z',
  },
]

export const PREVIEW_PLAN_LESSONS: PlanLessonLink[] = [
  {
    id: 'les-1',
    title: 'Factoring quadratic trinomials',
    topicId: 'topic-1',
    reviewedAt: '2026-11-18T10:00:00.000Z',
  },
  {
    id: 'les-2',
    title: 'Discriminant discovery lab',
    topicId: 'topic-2',
    reviewedAt: null,
  },
]

export const PREVIEW_PLAN_CATEGORIES: GradeCategory[] = [
  { id: 'cat-hw', classroomId: 'cls-9a', name: 'Homework', weight: 25, dropLowest: 0, color: null },
  { id: 'cat-cw', classroomId: 'cls-9a', name: 'Classwork', weight: 20, dropLowest: 0, color: null },
  { id: 'cat-quiz', classroomId: 'cls-9a', name: 'Quizzes', weight: 25, dropLowest: 0, color: null },
  { id: 'cat-test', classroomId: 'cls-9a', name: 'Tests', weight: 30, dropLowest: 0, color: null },
]
