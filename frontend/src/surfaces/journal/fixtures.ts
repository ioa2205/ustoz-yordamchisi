import type {
  Assignment,
  AttendanceRosterEntry,
  Grade,
  GradeCategory,
  RiskLevel,
  Student,
} from '@app/types'
import type { DayAttendance } from '@/features/attendance/hooks'
import type { LessonDatePick } from './journal-keys'

export type JournalPreviewState =
  | 'attendance'
  | 'attendance-done'
  | 'marks'
  | 'marks-phone'
  | 'empty'

export const PREVIEW_JOURNAL_STUDENTS: Student[] = [
  { id: 'stu-1', fullName: 'Ali Valiyev', email: 'ali.valiyev@maktab.uz' },
  { id: 'stu-2', fullName: 'Madina Karimova', email: 'madina.k@maktab.uz' },
  { id: 'stu-3', fullName: 'Timur Sokolov', email: 'timur.sokolov@maktab.uz' },
  { id: 'stu-4', fullName: 'Sevara Yusupova', email: null },
  { id: 'stu-5', fullName: 'Dilnoza Rustamova', email: 'dilnoza.r@maktab.uz' },
  { id: 'stu-6', fullName: 'Bobur Toshmatov', email: null },
  { id: 'stu-7', fullName: 'Alina Kuznetsova', email: 'alina.k@maktab.uz' },
  { id: 'stu-8', fullName: 'Jasur Abdullayev', email: 'jasur.a@maktab.uz' },
]

export const PREVIEW_ROSTER_PARTIAL: AttendanceRosterEntry[] = [
  { studentId: 'stu-1', fullName: 'Ali Valiyev', status: 'PRESENT', note: null, recordId: 'ar-1' },
  { studentId: 'stu-2', fullName: 'Madina Karimova', status: 'PRESENT', note: null, recordId: 'ar-2' },
  { studentId: 'stu-3', fullName: 'Timur Sokolov', status: 'ABSENT', note: null, recordId: 'ar-3' },
  { studentId: 'stu-4', fullName: 'Sevara Yusupova', status: 'LATE', note: null, recordId: 'ar-4' },
  { studentId: 'stu-5', fullName: 'Dilnoza Rustamova', status: null, note: null, recordId: null },
  { studentId: 'stu-6', fullName: 'Bobur Toshmatov', status: 'EXCUSED', note: null, recordId: 'ar-6' },
  { studentId: 'stu-7', fullName: 'Alina Kuznetsova', status: null, note: null, recordId: null },
  { studentId: 'stu-8', fullName: 'Jasur Abdullayev', status: null, note: null, recordId: null },
]

export const PREVIEW_ROSTER_DONE: AttendanceRosterEntry[] = [
  { studentId: 'stu-1', fullName: 'Ali Valiyev', status: 'PRESENT', note: null, recordId: 'ar-1' },
  { studentId: 'stu-2', fullName: 'Madina Karimova', status: 'PRESENT', note: null, recordId: 'ar-2' },
  { studentId: 'stu-3', fullName: 'Timur Sokolov', status: 'ABSENT', note: null, recordId: 'ar-3' },
  { studentId: 'stu-4', fullName: 'Sevara Yusupova', status: 'PRESENT', note: null, recordId: 'ar-4' },
  { studentId: 'stu-5', fullName: 'Dilnoza Rustamova', status: 'LATE', note: null, recordId: 'ar-5' },
  { studentId: 'stu-6', fullName: 'Bobur Toshmatov', status: 'EXCUSED', note: null, recordId: 'ar-6' },
  { studentId: 'stu-7', fullName: 'Alina Kuznetsova', status: 'PRESENT', note: null, recordId: 'ar-7' },
  { studentId: 'stu-8', fullName: 'Jasur Abdullayev', status: 'PRESENT', note: null, recordId: 'ar-8' },
]

export const PREVIEW_LESSON_PICKS: LessonDatePick[] = [
  { date: '2026-11-18', time: '09:00' },
  { date: '2026-11-20', time: '09:00' },
  { date: '2026-11-23', time: '09:00' },
  { date: '2026-11-25', time: '09:00' },
]

export const PREVIEW_MONTHLY_ATTENDANCE: Record<string, DayAttendance> = {
  '2026-11-02': { date: '2026-11-02', present: 7, total: 8, rate: 0.875 },
  '2026-11-04': { date: '2026-11-04', present: 8, total: 8, rate: 1 },
  '2026-11-06': { date: '2026-11-06', present: 6, total: 8, rate: 0.75 },
  '2026-11-09': { date: '2026-11-09', present: 8, total: 8, rate: 1 },
  '2026-11-11': { date: '2026-11-11', present: 5, total: 8, rate: 0.625 },
  '2026-11-13': { date: '2026-11-13', present: 7, total: 8, rate: 0.875 },
  '2026-11-16': { date: '2026-11-16', present: 8, total: 8, rate: 1 },
  '2026-11-18': { date: '2026-11-18', present: 7, total: 8, rate: 0.875 },
  '2026-11-20': { date: '2026-11-20', present: 6, total: 8, rate: 0.75 },
  '2026-11-23': { date: '2026-11-23', present: 7, total: 8, rate: 0.875 },
}

export const PREVIEW_CATEGORIES: GradeCategory[] = [
  { id: 'cat-exams', classroomId: 'cls-9a', name: 'Tests & Quizzes', weight: 60, dropLowest: 0, color: null },
  { id: 'cat-work', classroomId: 'cls-9a', name: 'Class & Homework', weight: 40, dropLowest: 0, color: null },
]

export const PREVIEW_ASSIGNMENTS: Assignment[] = [
  {
    id: 'asg-1',
    classroomId: 'cls-9a',
    topicId: null,
    categoryId: 'cat-exams',
    title: 'Unit test · Quadratic equations',
    description: null,
    type: 'TEST',
    maxScore: 100,
    assignedAt: '2026-11-12T09:00:00.000Z',
    dueAt: '2026-11-18T17:00:00.000Z',
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-12T09:00:00.000Z',
    updatedAt: '2026-11-12T09:00:00.000Z',
  },
  {
    id: 'asg-2',
    classroomId: 'cls-9a',
    topicId: null,
    categoryId: 'cat-exams',
    title: 'Quiz · Factoring',
    description: null,
    type: 'QUIZ',
    maxScore: 20,
    assignedAt: '2026-11-08T09:00:00.000Z',
    dueAt: '2026-11-11T17:00:00.000Z',
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-08T09:00:00.000Z',
    updatedAt: '2026-11-08T09:00:00.000Z',
  },
  {
    id: 'asg-3',
    classroomId: 'cls-9a',
    topicId: null,
    categoryId: 'cat-work',
    title: 'Homework · Discriminant',
    description: null,
    type: 'HOMEWORK',
    maxScore: 20,
    assignedAt: '2026-11-05T09:00:00.000Z',
    dueAt: '2026-11-07T17:00:00.000Z',
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-05T09:00:00.000Z',
    updatedAt: '2026-11-05T09:00:00.000Z',
  },
  {
    id: 'asg-4',
    classroomId: 'cls-9a',
    topicId: null,
    categoryId: 'cat-work',
    title: 'Classwork · Vieta formulas',
    description: null,
    type: 'CLASSWORK',
    maxScore: 10,
    assignedAt: '2026-11-14T09:00:00.000Z',
    dueAt: '2026-11-15T17:00:00.000Z',
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-14T09:00:00.000Z',
    updatedAt: '2026-11-14T09:00:00.000Z',
  },
  {
    id: 'asg-5',
    classroomId: 'cls-9a',
    topicId: null,
    categoryId: null,
    title: 'Project · Parabola models',
    description: null,
    type: 'PROJECT',
    maxScore: 50,
    assignedAt: '2026-11-19T09:00:00.000Z',
    dueAt: '2026-11-26T17:00:00.000Z',
    isPublished: false,
    standardIds: [],
    createdAt: '2026-11-19T09:00:00.000Z',
    updatedAt: '2026-11-19T09:00:00.000Z',
  },
]

function mkGrade(id: string, assignmentId: string, studentId: string, score: number): Grade {
  return {
    id,
    assignmentId,
    studentId,
    score,
    feedback: null,
    createdAt: '2026-11-18T10:00:00.000Z',
    updatedAt: '2026-11-18T10:00:00.000Z',
  }
}

export const PREVIEW_GRADES: Grade[] = [
  mkGrade('g-1', 'asg-1', 'stu-1', 92),
  mkGrade('g-2', 'asg-1', 'stu-2', 96),
  mkGrade('g-3', 'asg-1', 'stu-3', 54),
  mkGrade('g-4', 'asg-1', 'stu-4', 72),
  mkGrade('g-5', 'asg-1', 'stu-5', 48),
  mkGrade('g-6', 'asg-1', 'stu-6', 81),
  mkGrade('g-7', 'asg-1', 'stu-7', 88),
  mkGrade('g-8', 'asg-1', 'stu-8', 69),

  mkGrade('g-9', 'asg-2', 'stu-1', 18),
  mkGrade('g-10', 'asg-2', 'stu-2', 19),
  mkGrade('g-11', 'asg-2', 'stu-3', 11),
  mkGrade('g-12', 'asg-2', 'stu-4', 14),
  mkGrade('g-13', 'asg-2', 'stu-5', 10),
  mkGrade('g-14', 'asg-2', 'stu-6', 16),
  mkGrade('g-15', 'asg-2', 'stu-7', 17),

  mkGrade('g-16', 'asg-3', 'stu-1', 19),
  mkGrade('g-17', 'asg-3', 'stu-2', 20),
  mkGrade('g-18', 'asg-3', 'stu-3', 13),
  mkGrade('g-19', 'asg-3', 'stu-4', 15),
  mkGrade('g-20', 'asg-3', 'stu-5', 12),
  mkGrade('g-21', 'asg-3', 'stu-6', 17),
  mkGrade('g-22', 'asg-3', 'stu-7', 18),
  mkGrade('g-23', 'asg-3', 'stu-8', 16),

  mkGrade('g-24', 'asg-4', 'stu-1', 9),
  mkGrade('g-25', 'asg-4', 'stu-2', 10),
  mkGrade('g-26', 'asg-4', 'stu-3', 6),
  mkGrade('g-27', 'asg-4', 'stu-4', 8),
  mkGrade('g-28', 'asg-4', 'stu-6', 8),
  mkGrade('g-29', 'asg-4', 'stu-7', 9),

  mkGrade('g-30', 'asg-5', 'stu-1', 46),
  mkGrade('g-31', 'asg-5', 'stu-2', 49),
  mkGrade('g-32', 'asg-5', 'stu-4', 36),
]

export const PREVIEW_FLAGGED: Map<string, RiskLevel> = new Map<string, RiskLevel>([
  ['stu-3', 'HIGH'],
  ['stu-5', 'CRITICAL'],
])
