import type {
  Assignment,
  AttendanceRecord,
  Classroom,
  CommunicationLog,
  Grade,
  Intervention,
  LearningGoal,
  RiskLevel,
  Student,
  StudentNote,
} from '@app/types'

export type StudentProfilePreviewState = 'default' | 'empty'

export const PREVIEW_PROFILE_STUDENT: Student = {
  id: 'stu-3',
  fullName: 'Timur Sokolov',
  email: 'timur.sokolov@maktab.uz',
  parentEmail: 'elena.sokolova@maktab.uz',
  parentPhoneE164: '+998901234567',
}

export const PREVIEW_PROFILE_CLASSROOM: Classroom = {
  id: 'cls-9a',
  teacherId: 'teacher-1',
  name: '9-A',
  subject: 'Algebra',
  gradeLevel: '9',
  academicYear: '2026–2027',
  isActive: true,
  isArchived: false,
  archivedAt: null,
  studentCount: 28,
}

export interface ProfileResultItem {
  assignment: Assignment
  grade: Grade | undefined
  pct: number | null
  classAvg: number | null
  date: string | null
}

export interface ProfileStandardItem {
  id: string
  code: string | null
  title: string | null
  masteryLevel: string | null
}

const SAMPLE_ASSIGNMENTS: Assignment[] = [
  {
    id: 'a-1',
    classroomId: 'cls-9a',
    topicId: 'topic-1',
    categoryId: null,
    title: 'Unit test · Quadratic equations',
    description: null,
    type: 'TEST',
    maxScore: 100,
    assignedAt: '2026-11-18T09:00:00.000Z',
    dueAt: '2026-11-20T17:00:00.000Z',
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-18T09:00:00.000Z',
    updatedAt: '2026-11-18T09:00:00.000Z',
  },
  {
    id: 'a-2',
    classroomId: 'cls-9a',
    topicId: 'topic-1',
    categoryId: null,
    title: 'Quiz · Factoring trinomials',
    description: null,
    type: 'QUIZ',
    maxScore: 20,
    assignedAt: '2026-11-12T09:00:00.000Z',
    dueAt: '2026-11-14T17:00:00.000Z',
    isPublished: true,
    standardIds: [],
    createdAt: '2026-11-12T09:00:00.000Z',
    updatedAt: '2026-11-12T09:00:00.000Z',
  },
  {
    id: 'a-3',
    classroomId: 'cls-9a',
    topicId: 'topic-2',
    categoryId: null,
    title: 'Homework · Discriminant practice',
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
]

export const PREVIEW_PROFILE_RESULTS: ProfileResultItem[] = [
  {
    assignment: SAMPLE_ASSIGNMENTS[0]!,
    grade: {
      id: 'g-1',
      assignmentId: 'a-1',
      studentId: 'stu-3',
      score: 54,
      feedback: null,
      createdAt: '2026-11-20T12:00:00.000Z',
      updatedAt: '2026-11-20T12:00:00.000Z',
    },
    pct: 54,
    classAvg: 74,
    date: '2026-11-20T17:00:00.000Z',
  },
  {
    assignment: SAMPLE_ASSIGNMENTS[1]!,
    grade: {
      id: 'g-2',
      assignmentId: 'a-2',
      studentId: 'stu-3',
      score: 13,
      feedback: null,
      createdAt: '2026-11-14T12:00:00.000Z',
      updatedAt: '2026-11-14T12:00:00.000Z',
    },
    pct: 65,
    classAvg: 78,
    date: '2026-11-14T17:00:00.000Z',
  },
  {
    assignment: SAMPLE_ASSIGNMENTS[2]!,
    grade: {
      id: 'g-3',
      assignmentId: 'a-3',
      studentId: 'stu-3',
      score: 17,
      feedback: null,
      createdAt: '2026-11-07T12:00:00.000Z',
      updatedAt: '2026-11-07T12:00:00.000Z',
    },
    pct: 85,
    classAvg: 80,
    date: '2026-11-07T17:00:00.000Z',
  },
]

export const PREVIEW_PROFILE_ATTENDANCE: AttendanceRecord[] = [
  {
    id: 'att-1',
    classroomId: 'cls-9a',
    studentId: 'stu-3',
    date: '2026-11-23',
    status: 'PRESENT',
    note: null,
    createdAt: '2026-11-23T08:15:00.000Z',
    updatedAt: '2026-11-23T08:15:00.000Z',
  },
  {
    id: 'att-2',
    classroomId: 'cls-9a',
    studentId: 'stu-3',
    date: '2026-11-21',
    status: 'ABSENT',
    note: null,
    createdAt: '2026-11-21T08:15:00.000Z',
    updatedAt: '2026-11-21T08:15:00.000Z',
  },
  {
    id: 'att-3',
    classroomId: 'cls-9a',
    studentId: 'stu-3',
    date: '2026-11-19',
    status: 'LATE',
    note: null,
    createdAt: '2026-11-19T08:15:00.000Z',
    updatedAt: '2026-11-19T08:15:00.000Z',
  },
  {
    id: 'att-4',
    classroomId: 'cls-9a',
    studentId: 'stu-3',
    date: '2026-11-17',
    status: 'PRESENT',
    note: null,
    createdAt: '2026-11-17T08:15:00.000Z',
    updatedAt: '2026-11-17T08:15:00.000Z',
  },
]

export const PREVIEW_PROFILE_STANDARDS: ProfileStandardItem[] = [
  {
    id: 'std-1',
    code: 'ALG-9.2',
    title: 'Solve quadratic equations by factoring',
    masteryLevel: 'DEVELOPING',
  },
  {
    id: 'std-2',
    code: 'ALG-9.1',
    title: 'Linear systems and inequalities',
    masteryLevel: 'PROFICIENT',
  },
]

export const PREVIEW_PROFILE_INTERVENTIONS: Intervention[] = [
  {
    id: 'int-3',
    classroomId: 'cls-9a',
    studentId: 'stu-3',
    studentName: 'Timur Sokolov',
    type: 'TUTORING',
    status: 'IN_PROGRESS',
    title: 'After-class problem clinic twice a week',
    description: 'Focus on word problems.',
    aiRationale: 'Quiz average dropped from 74% to 58%.',
    effectivenessRating: null,
    startedAt: '2026-11-18T14:00:00.000Z',
    completedAt: null,
    createdAt: '2026-11-17T10:00:00.000Z',
    updatedAt: '2026-11-21T12:00:00.000Z',
    notes: [],
  },
]

export const PREVIEW_PROFILE_GOALS: LearningGoal[] = [
  {
    id: 'goal-1',
    studentId: 'stu-3',
    classroomId: 'cls-9a',
    title: 'Reach 75%+ on quadratic equations retake',
    description: 'Work through 6 guided factoring sets before Tuesday.',
    targetMetric: 'score',
    targetValue: 75,
    progressPercentage: 60,
    status: 'ACTIVE',
    milestones: [],
    dueAt: '2026-12-08T00:00:00.000Z',
    createdAt: '2026-11-10T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
  },
]

export const PREVIEW_PROFILE_NOTES: StudentNote[] = [
  {
    id: 'note-1',
    classroomId: 'cls-9a',
    studentId: 'stu-3',
    category: 'ACADEMIC',
    body: 'Understands linear steps clearly; needs extra time checking negative signs when factoring.',
    isPrivate: true,
    createdAt: '2026-11-21T11:30:00.000Z',
    updatedAt: '2026-11-21T11:30:00.000Z',
  },
]

export const PREVIEW_PROFILE_COMMUNICATION: CommunicationLog[] = [
  {
    id: 'comm-1',
    classroomId: 'cls-9a',
    studentId: 'stu-3',
    channel: 'PHONE',
    subject: 'Factoring quiz follow-up',
    body: 'Spoke with Elena Sokolova about after-class practice slots on Wednesdays.',
    actionItems: ['Attend Wednesday 15:00 clinic', 'Complete practice sheet B'],
    occurredAt: '2026-11-20T16:15:00.000Z',
    createdAt: '2026-11-20T16:15:00.000Z',
    updatedAt: '2026-11-20T16:15:00.000Z',
  },
]

export const PREVIEW_PROFILE_RISK: RiskLevel = 'HIGH'
