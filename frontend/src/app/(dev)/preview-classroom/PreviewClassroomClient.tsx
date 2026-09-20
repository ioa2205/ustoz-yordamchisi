'use client'

import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type {
  Assignment,
  AttendanceRoster,
  Classroom,
  ClassroomDashboard,
  Grade,
  GradeCategory,
  GradebookResponse,
  Intervention,
  Paginated,
  RiskLevel,
  RiskScore,
  Student,
  SyllabusUnit,
} from '@app/types'
import { TooltipProvider, cn } from '@app/ui'
import { qk } from '@/lib/query/keys'
import { ClassroomWorkspace } from '@/features/classrooms/ClassroomWorkspace'
import { ClassroomOverview } from '@/features/classrooms/ClassroomOverview'
import { GradebookGrid } from '@/features/grades/GradebookGrid'
import { AttendanceBoard } from '@/features/attendance/AttendanceBoard'
import { RosterView } from '@/features/students/RosterView'
import { AssignmentsTable } from '@/features/assignments/AssignmentsTable'
import { SyllabusTree } from '@/features/syllabus/SyllabusTree'
import { InterventionBoard } from '@/features/interventions/InterventionBoard'

const ID = 'preview'

function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const STUDENTS: Student[] = [
  { id: 's1', fullName: 'Ali Valiyev', email: 'ali@example.uz', parentEmail: 'parent.ali@example.uz' },
  { id: 's2', fullName: 'Madina Karimova', email: 'madina@example.uz', parentEmail: 'parent.madina@example.uz' },
  { id: 's3', fullName: 'Bobur Rasulov', email: 'bobur@example.uz', parentEmail: null },
  { id: 's4', fullName: 'Nilufar Tosheva', email: 'nilufar@example.uz', parentEmail: 'parent.nilufar@example.uz' },
  { id: 's5', fullName: 'Jasur Aliyev', email: null, parentEmail: 'parent.jasur@example.uz' },
  { id: 's6', fullName: 'Sevara Yusupova', email: 'sevara@example.uz', parentEmail: null },
  { id: 's7', fullName: 'Dilshod Ergashev', email: 'dilshod@example.uz', parentEmail: 'parent.dilshod@example.uz' },
  { id: 's8', fullName: 'Kamola Saidova', email: 'kamola@example.uz', parentEmail: 'parent.kamola@example.uz' },
  { id: 's9', fullName: 'Temur Norqulov', email: 'temur@example.uz', parentEmail: null },
  { id: 's10', fullName: 'Zilola Abdullayeva', email: 'zilola@example.uz', parentEmail: 'parent.zilola@example.uz' },
  { id: 's11', fullName: 'Sardor Ismoilov', email: null, parentEmail: 'parent.sardor@example.uz' },
  { id: 's12', fullName: 'Malika Qodirova', email: 'malika@example.uz', parentEmail: 'parent.malika@example.uz' },
]

const CATEGORIES: GradeCategory[] = [
  { id: 'c1', classroomId: ID, name: 'Homework', weight: 0.3, dropLowest: 0, color: null },
  { id: 'c2', classroomId: ID, name: 'Tests and exams', weight: 0.7, dropLowest: 0, color: null },
]

const ASSIGNMENTS: Assignment[] = [
  mkAssignment('a1', 'HW 1 · Linear equations', 'HOMEWORK', 'c1', 20),
  mkAssignment('a2', 'HW 2 · Quadratic equations', 'HOMEWORK', 'c1', 20),
  mkAssignment('a3', 'Quiz · Factorising', 'QUIZ', 'c2', 10),
  mkAssignment('a4', 'Unit test 1', 'TEST', 'c2', 100),
  mkAssignment('a5', 'Project · Modelling', 'PROJECT', null, 50),
  mkAssignment('a6', 'Classwork · Graphs', 'CLASSWORK', null, 15),
]

// [studentIdx][assignmentIdx]; null = ungraded. Spread to exercise green/amber/red.
const SCORES: Array<Array<number | null>> = [
  [18, 17, 9, 88, 46, 14],
  [12, 14, 6, 72, 30, 11],
  [9, null, 4, 51, 22, 7],
  [20, 19, 10, 95, 48, 15],
  [null, 15, 7, 64, null, 12],
  [15, 16, 8, 80, 40, 13],
  [17, 18, 9, 84, 44, 14],
  [13, 12, 5, 68, 28, 10],
  [19, 20, 10, 92, 47, 15],
  [11, 13, 6, 60, null, 9],
  [16, 15, 8, 78, 38, 13],
  [8, 10, null, 48, 20, 6],
]

const RISK_LEVELS: RiskLevel[] = [
  'LOW', 'MEDIUM', 'CRITICAL', 'LOW', 'HIGH', 'MEDIUM',
  'LOW', 'MEDIUM', 'LOW', 'HIGH', 'LOW', 'CRITICAL',
]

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

function buildSyllabus(): SyllabusUnit[] {
  return [
    {
      id: 'u1',
      classroomId: ID,
      title: 'Unit 1 · Foundations',
      description: null,
      order: 0,
      topics: [
        { id: 't1', unitId: 'u1', title: 'Variables and expressions', description: null, order: 0 },
        { id: 't2', unitId: 'u1', title: 'Linear equations', description: null, order: 1 },
      ],
    },
    {
      id: 'u2',
      classroomId: ID,
      title: 'Unit 2 · Functions',
      description: null,
      order: 1,
      topics: [
        { id: 't3', unitId: 'u2', title: 'Quadratic equations', description: null, order: 0 },
        { id: 't4', unitId: 'u2', title: 'Graphing functions', description: null, order: 1 },
      ],
    },
  ]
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
    base('i1', 4, 'TUTORING', 'SUGGESTED', 'Weekly tutoring session'),
    base('i2', 2, 'PARENT_CONTACT', 'PLANNED', 'Call home — missing assignments'),
    base('i3', 1, 'EXTRA_PRACTICE', 'IN_PROGRESS', 'Extra practice · quadratic equations'),
    base('i4', 0, 'ONE_ON_ONE', 'COMPLETED', 'One-to-one conversation'),
  ]
}

function buildRoster(date: string): AttendanceRoster {
  const statuses: Array<AttendanceRoster['roster'][number]['status']> = [
    'PRESENT',
    'LATE',
    'ABSENT',
    'PRESENT',
    'EXCUSED',
    null,
  ]
  return {
    classroomId: ID,
    date,
    roster: STUDENTS.map((s, i) => ({
      studentId: s.id,
      fullName: s.fullName,
      status: statuses[i] ?? null,
      note: null,
      recordId: statuses[i] ? `att-${i}` : null,
    })),
  }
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
  const assignments = ASSIGNMENTS
  const classroom: Classroom = {
    id: ID,
    name: 'Algebra · Grade 9-A',
    subject: 'Mathematics',
    gradeLevel: '9',
    academicYear: '2025–2026',
    archivedAt: null,
    studentCount: STUDENTS.length,
  }
  const dashboard: ClassroomDashboard = {
    classroomId: ID,
    studentCount: STUDENTS.length,
    avgGrade: 82,
    recentRiskScoreDeltas: [risks[2]!, risks[4]!, risks[1]!],
    lastAssignments: [assignments[3]!, assignments[2]!, assignments[0]!],
  }
  const gradebookPage: GradebookResponse = {
    students: STUDENTS,
    assignments,
    grades: buildGrades(),
    pageInfo: { nextCursor: null },
  }
  const studentsPage: Paginated<Student> = {
    items: STUDENTS,
    pageInfo: { nextCursor: null, hasMore: false },
  }
  const risksPage: Paginated<RiskScore> = {
    items: risks,
    pageInfo: { nextCursor: null, hasMore: false },
  }
  const date = todayIso()
  const month = date.slice(0, 7)

  client.setQueryData(qk.classrooms.detail(ID), classroom)
  client.setQueryData(qk.classrooms.dashboard(ID), dashboard)
  client.setQueryData(qk.classrooms.gradeCategories(ID), CATEGORIES)
  client.setQueryData(qk.classrooms.gradebook(ID), {
    pages: [gradebookPage],
    pageParams: [null],
  })
  client.setQueryData(qk.classrooms.riskScores(ID, {}), {
    pages: [risksPage],
    pageParams: [null],
  })
  client.setQueryData(qk.students.list(ID, { search: undefined }), {
    pages: [studentsPage],
    pageParams: [null],
  })
  client.setQueryData(qk.classrooms.attendance(ID, date), buildRoster(date))
  client.setQueryData(qk.classrooms.attendanceMonth(ID, month), {})
  client.setQueryData(qk.classrooms.assignments(ID, {}), {
    pages: [{ items: assignments, pageInfo: { nextCursor: null, hasMore: false } }],
    pageParams: [null],
  })
  client.setQueryData(qk.classrooms.syllabus(ID), { units: buildSyllabus() })
  client.setQueryData(qk.classrooms.interventions(ID), buildInterventions())

  return client
}

const TABS = [
  'overview',
  'roster',
  'syllabus',
  'assignments',
  'gradebook',
  'attendance',
  'interventions',
] as const
type PreviewTab = (typeof TABS)[number]

export function PreviewClassroomClient({ tab }: { tab: string }) {
  const [client] = useState(seedClient)
  const [active, setActive] = useState<PreviewTab>(
    (TABS.includes(tab as PreviewTab) ? tab : 'gradebook') as PreviewTab,
  )

  return (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        {/* dev-only tab selector (the real hub uses route-driven tabs). Tagged so
            screenshot tooling can hide this harness chrome — it is not product UI. */}
        <div
          data-preview-chrome
          className="flex items-center gap-1.5 overflow-x-auto border-b border-border bg-secondary/40 px-4 py-2"
        >
          {TABS.map((tb) => (
            <button
              key={tb}
              type="button"
              onClick={() => setActive(tb)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-medium capitalize',
                active === tb ? 'bg-foreground text-background' : 'text-muted-foreground',
              )}
            >
              {tb}
            </button>
          ))}
        </div>
        <ClassroomWorkspace classroomId={ID}>
          {active === 'overview' ? (
            <ClassroomOverview classroomId={ID} />
          ) : active === 'roster' ? (
            <RosterView classroomId={ID} />
          ) : active === 'syllabus' ? (
            <SyllabusTree classroomId={ID} />
          ) : active === 'assignments' ? (
            <AssignmentsTable classroomId={ID} />
          ) : active === 'attendance' ? (
            <AttendanceBoard classroomId={ID} />
          ) : active === 'interventions' ? (
            <InterventionBoard classroomId={ID} />
          ) : (
            <GradebookGrid classroomId={ID} />
          )}
        </ClassroomWorkspace>
      </TooltipProvider>
    </QueryClientProvider>
  )
}
