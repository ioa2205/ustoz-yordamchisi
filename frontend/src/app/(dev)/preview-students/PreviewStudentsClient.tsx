'use client'

import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type {
  Assignment,
  AttendanceRecord,
  Classroom,
  CommunicationLog,
  Grade,
  GradeCategory,
  GradebookResponse,
  Intervention,
  LearningGoal,
  Paginated,
  RiskLevel,
  RiskScore,
  Student,
  StudentNote,
} from '@app/types'
import { TooltipProvider, cn } from '@app/ui'
import { qk } from '@/lib/query/keys'
import { StudentProfile } from '@/features/students/StudentProfile'
import { CrossGradebook } from '@/features/grades/CrossGradebook'
import { CrossInterventions } from '@/features/interventions/CrossInterventions'

const ID = 'preview'
const STUDENT_ID = 's2'

const STUDENTS: Student[] = [
  { id: 's1', fullName: 'Ali Valiyev', email: 'ali@example.uz', parentEmail: 'parent.ali@example.uz' },
  {
    id: 's2',
    fullName: 'Madina Karimova',
    email: 'madina@example.uz',
    parentEmail: 'parent.madina@example.uz',
  },
  { id: 's3', fullName: 'Bobur Rasulov', email: 'bobur@example.uz', parentEmail: null },
  { id: 's4', fullName: 'Nilufar Tosheva', email: 'nilufar@example.uz', parentEmail: 'parent.nilufar@example.uz' },
  { id: 's5', fullName: 'Jasur Aliyev', email: null, parentEmail: 'parent.jasur@example.uz' },
  { id: 's6', fullName: 'Sevara Yusupova', email: 'sevara@example.uz', parentEmail: null },
]

const CATEGORIES: GradeCategory[] = [
  { id: 'c1', classroomId: ID, name: 'Homework', weight: 0.3, dropLowest: 0, color: null },
  { id: 'c2', classroomId: ID, name: 'Tests', weight: 0.7, dropLowest: 0, color: null },
]

const ASSIGNMENTS: Assignment[] = [
  mkAssignment('a1', 'HW 1 · Linear equations', 'HOMEWORK', 'c1', 20),
  mkAssignment('a2', 'HW 2 · Quadratics', 'HOMEWORK', 'c1', 20),
  mkAssignment('a3', 'Quiz · Factoring', 'QUIZ', 'c2', 10),
  mkAssignment('a4', 'Unit Test 1', 'TEST', 'c2', 100),
  mkAssignment('a5', 'Project · Modeling', 'PROJECT', null, 50),
  mkAssignment('a6', 'Classwork · Graphs', 'CLASSWORK', null, 15),
]

const SCORES: Array<Array<number | null>> = [
  [18, 17, 9, 88, 46, 14],
  [12, 14, 6, 72, 30, 11],
  [9, null, 4, 51, 22, 7],
  [20, 19, 10, 95, 48, 15],
  [null, 15, 7, 64, null, 12],
  [15, 16, 8, 80, 40, 13],
]

const RISK_LEVELS: RiskLevel[] = ['LOW', 'MEDIUM', 'CRITICAL', 'LOW', 'HIGH', 'MEDIUM']

function mkAssignment(
  id: string,
  title: string,
  type: Assignment['type'],
  categoryId: string | null,
  maxScore: number,
): Assignment {
  return {
    id,
    classroomId: ID,
    topicId: null,
    categoryId,
    title,
    description: null,
    type,
    maxScore,
    assignedAt: null,
    dueAt: null,
    isPublished: true,
    standardIds: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

function buildGrades(): Grade[] {
  const out: Grade[] = []
  SCORES.forEach((row, si) => {
    row.forEach((score, ai) => {
      if (score === null) return
      out.push({
        id: `g-${si}-${ai}`,
        assignmentId: ASSIGNMENTS[ai]!.id,
        studentId: STUDENTS[si]!.id,
        score,
        feedback: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      })
    })
  })
  return out
}

function buildRisks(): RiskScore[] {
  return STUDENTS.map((s, i) => {
    const level = RISK_LEVELS[i]!
    const composite =
      level === 'CRITICAL' ? 86 : level === 'HIGH' ? 68 : level === 'MEDIUM' ? 44 : 18
    return {
      id: `r-${i}`,
      classroomId: ID,
      studentId: s.id,
      studentName: s.fullName,
      composite,
      score: composite,
      level,
      riskLevel: level,
      gradeTrendScore: composite - 5,
      missingWorkScore: composite + 2,
      attendanceScore: composite - 10,
      recentPerformanceScore: composite,
      aiPredictionScore: composite + 4,
      factors: {},
      computedAt: '2026-06-01T00:00:00.000Z',
    }
  })
}

function buildInterventions(): Intervention[] {
  const base = (
    id: string,
    studentIdx: number,
    type: Intervention['type'],
    status: Intervention['status'],
    title: string,
  ): Intervention => ({
    id,
    classroomId: ID,
    studentId: STUDENTS[studentIdx]!.id,
    studentName: STUDENTS[studentIdx]!.fullName,
    type,
    status,
    title,
    description: null,
    aiRationale: null,
    effectivenessRating: null,
    startedAt: null,
    completedAt: null,
    createdAt: '2026-05-20T00:00:00.000Z',
    updatedAt: '2026-05-20T00:00:00.000Z',
    notes: [],
  })
  return [
    base('i1', 4, 'TUTORING', 'SUGGESTED', 'Weekly tutoring sessions'),
    base('i2', 2, 'PARENT_CONTACT', 'PLANNED', 'Call parent about missing work'),
    base('i3', 1, 'EXTRA_PRACTICE', 'IN_PROGRESS', 'Extra practice set · quadratics'),
    base('i4', 5, 'PEER_SUPPORT', 'IN_PROGRESS', 'Pair with peer mentor'),
    base('i5', 0, 'ONE_ON_ONE', 'COMPLETED', '1:1 check-in'),
  ]
}

// --- profile sub-resources for the focused student (s2) ---

function buildAttendance(): AttendanceRecord[] {
  const days: Array<[string, AttendanceRecord['status']]> = [
    ['2026-06-05', 'PRESENT'],
    ['2026-06-04', 'LATE'],
    ['2026-06-03', 'PRESENT'],
    ['2026-06-02', 'ABSENT'],
    ['2026-06-01', 'PRESENT'],
    ['2026-05-29', 'EXCUSED'],
    ['2026-05-28', 'PRESENT'],
  ]
  return days.map(([date, status], i) => ({
    id: `att-${i}`,
    classroomId: ID,
    studentId: STUDENT_ID,
    date,
    status,
    note: null,
    createdAt: `${date}T08:00:00.000Z`,
    updatedAt: `${date}T08:00:00.000Z`,
  }))
}

function buildNotes(): StudentNote[] {
  return [
    {
      id: 'n1',
      classroomId: ID,
      studentId: STUDENT_ID,
      category: 'POSITIVE',
      body: 'Volunteered to present the group solution — strong on factoring.',
      isPrivate: false,
      authorId: null,
      createdAt: '2026-05-30T10:00:00.000Z',
      updatedAt: '2026-05-30T10:00:00.000Z',
    },
    {
      id: 'n2',
      classroomId: ID,
      studentId: STUDENT_ID,
      category: 'ACADEMIC',
      body: 'Missed two homework sets this unit; follow up on quadratics.',
      isPrivate: false,
      authorId: null,
      createdAt: '2026-05-26T10:00:00.000Z',
      updatedAt: '2026-05-26T10:00:00.000Z',
    },
  ]
}

function buildCommunication(): CommunicationLog[] {
  return [
    {
      id: 'cm1',
      classroomId: ID,
      studentId: STUDENT_ID,
      channel: 'PHONE',
      subject: 'Catch-up plan for quadratics',
      body: 'Called parent; agreed on a two-week catch-up plan and extra practice at home.',
      actionItems: ['Send practice set', 'Check in next Friday'],
      occurredAt: '2026-05-27T15:00:00.000Z',
      createdAt: '2026-05-27T15:00:00.000Z',
      updatedAt: '2026-05-27T15:00:00.000Z',
    },
  ]
}

function buildStandards(): Array<Record<string, unknown>> {
  return [
    { id: 'st1', code: 'A.REI.3', title: 'Solve linear equations', masteryLevel: 'PROFICIENT' },
    { id: 'st2', code: 'A.SSE.3', title: 'Factor quadratic expressions', masteryLevel: 'DEVELOPING' },
    { id: 'st3', code: 'F.IF.7', title: 'Graph functions', masteryLevel: 'BEGINNING' },
  ]
}

function buildGoals(): LearningGoal[] {
  return [
    {
      id: 'lg1',
      studentId: STUDENT_ID,
      classroomId: ID,
      title: 'Raise test average to 80%',
      description: 'Focus on quadratics and consistent homework completion.',
      targetMetric: 'avg',
      targetValue: 80,
      progressPercentage: 65,
      status: 'ACTIVE',
      milestones: [],
      dueAt: null,
      createdAt: '2026-05-01T00:00:00.000Z',
      updatedAt: '2026-05-28T00:00:00.000Z',
    },
    {
      id: 'lg2',
      studentId: STUDENT_ID,
      classroomId: ID,
      title: 'Complete all homework for Unit 2',
      description: null,
      targetMetric: 'count',
      targetValue: 8,
      progressPercentage: 40,
      status: 'ACTIVE',
      milestones: [],
      dueAt: null,
      createdAt: '2026-05-10T00:00:00.000Z',
      updatedAt: '2026-05-28T00:00:00.000Z',
    },
  ]
}

function seedClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        staleTime: Infinity,
        gcTime: Infinity,
      },
    },
  })

  const risks = buildRisks()
  const classroom: Classroom = {
    id: ID,
    name: 'Algebra II · Grade 9-A',
    subject: 'Mathematics',
    gradeLevel: '9',
    academicYear: '2025–2026',
    archivedAt: null,
    studentCount: STUDENTS.length,
  }
  const classroomsPage: Paginated<Classroom> = {
    items: [classroom, { ...classroom, id: 'preview-2', name: 'Geometry · Grade 9-B' }],
    pageInfo: { nextCursor: null, hasMore: false },
  }
  const gradebookPage: GradebookResponse = {
    students: STUDENTS,
    assignments: ASSIGNMENTS,
    grades: buildGrades(),
    pageInfo: { nextCursor: null },
  }
  const risksPage: Paginated<RiskScore> = {
    items: risks,
    pageInfo: { nextCursor: null, hasMore: false },
  }

  // Cross-classroom picker + per-classroom boards.
  client.setQueryData(qk.classrooms.list({}), { pages: [classroomsPage], pageParams: [null] })
  client.setQueryData(qk.classrooms.detail(ID), classroom)
  client.setQueryData(qk.classrooms.gradeCategories(ID), CATEGORIES)
  client.setQueryData(qk.classrooms.gradebook(ID), { pages: [gradebookPage], pageParams: [null] })
  client.setQueryData(qk.classrooms.riskScores(ID, {}), { pages: [risksPage], pageParams: [null] })
  client.setQueryData(qk.classrooms.interventions(ID), buildInterventions())

  // Student profile dossier (focused student s2).
  client.setQueryData(qk.students.detail(STUDENT_ID), STUDENTS[1]!)
  client.setQueryData(qk.students.attendance(STUDENT_ID), buildAttendance())
  client.setQueryData(qk.students.notes(STUDENT_ID), buildNotes())
  client.setQueryData(qk.students.communication(STUDENT_ID), buildCommunication())
  client.setQueryData(qk.students.standards(STUDENT_ID), buildStandards())
  client.setQueryData(qk.students.goals(STUDENT_ID), buildGoals())

  return client
}

const VIEWS = ['profile', 'gradebook', 'interventions'] as const
type PreviewView = (typeof VIEWS)[number]

export function PreviewStudentsClient({ view }: { view: string }) {
  const [client] = useState(seedClient)
  const [active, setActive] = useState<PreviewView>(
    (VIEWS.includes(view as PreviewView) ? view : 'profile') as PreviewView,
  )

  return (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <div className="flex items-center gap-1.5 border-b border-border bg-secondary/40 px-4 py-2">
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setActive(v)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-medium capitalize',
                active === v ? 'bg-foreground text-background' : 'text-muted-foreground',
              )}
            >
              {v}
            </button>
          ))}
        </div>
        {active === 'profile' ? (
          <StudentProfile studentId={STUDENT_ID} classroomId={ID} />
        ) : active === 'gradebook' ? (
          <CrossGradebook />
        ) : (
          <CrossInterventions />
        )}
      </TooltipProvider>
    </QueryClientProvider>
  )
}
