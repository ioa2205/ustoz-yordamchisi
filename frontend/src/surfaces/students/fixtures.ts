import type { Assignment, Grade, LearningGoal, Student, StudentNote } from '@app/types'
import type { EnrichedStudent } from './students-model'
import type { StudentDrawerData } from './parts/StudentDrawer'

export type StudentsPreviewState = 'default' | 'drawer' | 'empty'

export const PREVIEW_STUDENTS_RAW: Student[] = [
  {
    id: 'stu-1',
    fullName: 'Ali Valiyev',
    email: 'ali.valiyev@maktab.uz',
    parentEmail: 'parent.valiyev@maktab.uz',
  },
  {
    id: 'stu-2',
    fullName: 'Madina Karimova',
    email: 'madina.k@maktab.uz',
    parentPhoneE164: '+998901112233',
  },
  {
    id: 'stu-3',
    fullName: 'Timur Sokolov',
    email: 'timur.sokolov@maktab.uz',
    parentEmail: 'elena.sokolova@maktab.uz',
  },
  {
    id: 'stu-4',
    fullName: 'Sevara Yusupova',
    email: null,
    parentPhoneE164: '+998903334455',
  },
  {
    id: 'stu-5',
    fullName: 'Dilnoza Rustamova',
    email: 'dilnoza.r@maktab.uz',
    parentEmail: 'parent.rustamova@maktab.uz',
  },
  {
    id: 'stu-6',
    fullName: 'Bobur Toshmatov',
    email: null,
    parentEmail: null,
  },
]

export const PREVIEW_ENRICHED_STUDENTS: EnrichedStudent[] = [
  { student: PREVIEW_STUDENTS_RAW[0]!, riskLevel: 'LOW', attendancePct: 96, averagePct: 89 },
  { student: PREVIEW_STUDENTS_RAW[1]!, riskLevel: 'LOW', attendancePct: 100, averagePct: 94 },
  { student: PREVIEW_STUDENTS_RAW[2]!, riskLevel: 'HIGH', attendancePct: 86, averagePct: 58 },
  { student: PREVIEW_STUDENTS_RAW[3]!, riskLevel: 'MEDIUM', attendancePct: 88, averagePct: 71 },
  { student: PREVIEW_STUDENTS_RAW[4]!, riskLevel: 'CRITICAL', attendancePct: 74, averagePct: 52 },
  { student: PREVIEW_STUDENTS_RAW[5]!, riskLevel: 'LOW', attendancePct: 92, averagePct: 81 },
]

const SAMPLE_ASSIGNMENTS: Assignment[] = [
  {
    id: 'a-1',
    classroomId: 'cls-9a',
    topicId: null,
    categoryId: null,
    title: 'Unit test · Quadratic equations',
    description: null,
    type: 'TEST',
    maxScore: 100,
    assignedAt: '2026-11-14T09:00:00.000Z',
    dueAt: '2026-11-18T17:00:00.000Z',
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-14T09:00:00.000Z',
    updatedAt: '2026-11-14T09:00:00.000Z',
  },
  {
    id: 'a-2',
    classroomId: 'cls-9a',
    topicId: null,
    categoryId: null,
    title: 'Quiz · Factoring',
    description: null,
    type: 'QUIZ',
    maxScore: 20,
    assignedAt: '2026-11-08T09:00:00.000Z',
    dueAt: '2026-11-10T17:00:00.000Z',
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-08T09:00:00.000Z',
    updatedAt: '2026-11-08T09:00:00.000Z',
  },
  {
    id: 'a-3',
    classroomId: 'cls-9a',
    topicId: null,
    categoryId: null,
    title: 'Homework · Discriminant',
    description: null,
    type: 'HOMEWORK',
    maxScore: 20,
    assignedAt: '2026-11-03T09:00:00.000Z',
    dueAt: '2026-11-05T17:00:00.000Z',
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-03T09:00:00.000Z',
    updatedAt: '2026-11-03T09:00:00.000Z',
  },
]

const SAMPLE_GRADES: Grade[] = [
  {
    id: 'g-1',
    assignmentId: 'a-1',
    studentId: 'stu-3',
    score: 54,
    feedback: null,
    createdAt: '2026-11-18T10:00:00.000Z',
    updatedAt: '2026-11-18T10:00:00.000Z',
  },
  {
    id: 'g-2',
    assignmentId: 'a-2',
    studentId: 'stu-3',
    score: 13,
    feedback: null,
    createdAt: '2026-11-10T10:00:00.000Z',
    updatedAt: '2026-11-10T10:00:00.000Z',
  },
  {
    id: 'g-3',
    assignmentId: 'a-3',
    studentId: 'stu-3',
    score: 16,
    feedback: null,
    createdAt: '2026-11-05T10:00:00.000Z',
    updatedAt: '2026-11-05T10:00:00.000Z',
  },
]

export const PREVIEW_DRAWER_NOTES: StudentNote[] = [
  {
    id: 'note-1',
    classroomId: 'cls-9a',
    studentId: 'stu-3',
    category: 'ACADEMIC',
    body: 'Understands linear steps clearly; mixes up signs when factoring with negative c.',
    isPrivate: true,
    createdAt: '2026-11-19T12:00:00.000Z',
    updatedAt: '2026-11-19T12:00:00.000Z',
  },
]

export const PREVIEW_DRAWER_GOALS: LearningGoal[] = [
  {
    id: 'goal-1',
    studentId: 'stu-3',
    classroomId: 'cls-9a',
    title: 'Solve 8/10 quadratic factoring problems accurately',
    description: null,
    targetMetric: 'score',
    targetValue: 80,
    progressPercentage: 65,
    status: 'ACTIVE',
    milestones: [],
    dueAt: '2026-12-10T00:00:00.000Z',
    createdAt: '2026-11-05T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
  },
]

export function previewDrawerFor(
  studentId: string | null,
  notes: StudentNote[] = PREVIEW_DRAWER_NOTES,
): StudentDrawerData | null {
  if (!studentId) return null
  const row =
    PREVIEW_ENRICHED_STUDENTS.find((item) => item.student.id === studentId) ??
    PREVIEW_ENRICHED_STUDENTS[2]!

  return {
    student: row.student,
    riskLevel: row.riskLevel,
    attendanceSummary: {
      present: 18,
      late: 2,
      absent: 3,
      excused: 1,
      total: 24,
      ratePct: row.attendancePct ?? 83,
    },
    averagePct: row.averagePct,
    marks: SAMPLE_ASSIGNMENTS.map((assignment, idx) => ({
      assignment,
      grade: SAMPLE_GRADES[idx]!,
    })),
    notes,
    goals: PREVIEW_DRAWER_GOALS,
    loading: false,
  }
}
