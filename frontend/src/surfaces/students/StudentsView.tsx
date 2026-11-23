'use client'

import '@/styles/desk-students.css'
import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { RiskScore, Student } from '@app/types'
import { toast } from '@app/ui'
import { useConfirm } from '@/components/desk'
import type { WidgetStatus } from '@/components/dashboard/model'
import { getFromCacheList } from '@/features/_shared/format'
import { latestPerStudent, riskDigestQuery } from '@/features/classrooms/class-pulse'
import {
  buildGradeMap,
  weightedAverage,
} from '@/features/grades/gradebook-compute'
import {
  flattenGradebook,
  useGradeCategories,
  useGradebook,
} from '@/features/grades/hooks'
import {
  useCreateStudentNote,
  useDeleteStudent,
  useStudent,
  useStudentAttendance,
  useStudentGoals,
  useStudentNotes,
  useStudents,
} from '@/features/students/hooks'
import { qk } from '@/lib/query/keys'
import { routes } from '@/lib/routes'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { AddStudentDialog } from './parts/AddStudentDialog'
import { BulkAddDialog } from './parts/BulkAddDialog'
import type { StudentDrawerData, StudentMarkItem } from './parts/StudentDrawer'
import { StudentsContent } from './StudentsContent'
import {
  extractRiskMetrics,
  sortStudents,
  summarizeStudentAttendance,
  type EnrichedStudent,
  type StudentSort,
} from './students-model'

export function StudentsView({
  classroomId,
  initialStudentId,
}: {
  classroomId: string
  initialStudentId?: string | undefined
}) {
  const t = useTranslations('app')
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const confirm = useConfirm()

  const urlStudentId = searchParams.get('student') ?? initialStudentId ?? null

  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search.trim(), 250)
  const [sort, setSort] = useState<StudentSort>('name')
  const [addOpen, setAddOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [isPhone, setIsPhone] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 759px)')
    const apply = () => setIsPhone(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  const studentsQuery = useStudents(classroomId, q ? { search: q } : {})
  const riskQuery = useQuery(riskDigestQuery(classroomId))
  const gradebookQuery = useGradebook(classroomId)
  const categoriesQuery = useGradeCategories(classroomId)
  const removeMutation = useDeleteStudent(classroomId)

  const studentDetail = useStudent(urlStudentId ?? undefined)
  const studentAttendance = useStudentAttendance(urlStudentId ?? undefined)
  const studentNotes = useStudentNotes(urlStudentId ?? undefined, classroomId)
  const studentGoals = useStudentGoals(urlStudentId ?? undefined)
  const createNote = useCreateStudentNote(urlStudentId ?? '__noop__')

  const rawStudents = useMemo(
    () => getFromCacheList<Student>(studentsQuery.data?.pages),
    [studentsQuery.data],
  )

  const riskByStudent = useMemo(() => {
    const map = new Map<string, RiskScore>()
    for (const score of latestPerStudent(riskQuery.data?.items ?? [])) {
      map.set(score.studentId, score)
    }
    return map
  }, [riskQuery.data])

  const gradebook = useMemo(
    () => flattenGradebook(gradebookQuery.data?.pages),
    [gradebookQuery.data],
  )
  const gradeMap = useMemo(() => buildGradeMap(gradebook.grades), [gradebook.grades])

  const enrichedRows = useMemo<EnrichedStudent[]>(() => {
    const categories = categoriesQuery.data ?? []
    const rows = rawStudents.map((student) => {
      const risk = extractRiskMetrics(riskByStudent.get(student.id))
      const computedAvg = weightedAverage(
        student.id,
        gradebook.assignments,
        gradeMap,
        categories,
      )
      return {
        student,
        riskLevel: risk.riskLevel,
        attendancePct: risk.attendancePct,
        averagePct: computedAvg ?? risk.averagePct,
      }
    })
    return sortStudents(rows, sort)
  }, [rawStudents, riskByStudent, gradebook.assignments, gradeMap, categoriesQuery.data, sort])

  function handleSelectStudent(studentId: string | null) {
    router.replace(
      routes.classStudents(classroomId, studentId ? { student: studentId } : undefined),
      { scroll: false },
    )
  }

  async function handleRemoveStudent(item: EnrichedStudent) {
    const ok = await confirm({
      title: t('students.confirmRemoveTitle', { name: item.student.fullName }),
      body: t('students.confirmRemoveBody'),
      confirmLabel: t('students.remove'),
      cancelLabel: t('common.cancel'),
      closeLabel: t('common.close'),
      tone: 'danger',
    })
    if (!ok) return
    removeMutation.mutate(item.student.id, {
      onSuccess: () => {
        if (urlStudentId === item.student.id) {
          handleSelectStudent(null)
        }
        void queryClient.invalidateQueries({ queryKey: qk.classrooms.dashboard(classroomId) })
        void queryClient.invalidateQueries({ queryKey: ['classrooms', 'list'] })
        toast.success(t('students.removedToast'))
      },
    })
  }

  const drawerData = useMemo<StudentDrawerData | null>(() => {
    if (!urlStudentId) return null
    const row = enrichedRows.find((item) => item.student.id === urlStudentId)
    const student = row?.student ?? studentDetail.data
    if (!student) return null

    const attendanceSummary = summarizeStudentAttendance(
      studentAttendance.data ?? [],
      classroomId,
    )

    const marks: StudentMarkItem[] = []
    for (const assignment of gradebook.assignments) {
      const grade = gradeMap.get(`${assignment.id}:${student.id}`)
      if (grade && grade.score !== null && grade.score !== undefined) {
        marks.push({ assignment, grade })
      }
    }
    marks.sort((a, b) => {
      const da = Date.parse(a.assignment.dueAt ?? a.assignment.createdAt) || 0
      const db = Date.parse(b.assignment.dueAt ?? b.assignment.createdAt) || 0
      return db - da
    })

    return {
      student,
      riskLevel: row?.riskLevel ?? null,
      attendanceSummary,
      averagePct: row?.averagePct ?? null,
      marks,
      notes: studentNotes.data ?? [],
      goals: studentGoals.data ?? [],
      loading:
        studentAttendance.isLoading ||
        studentNotes.isLoading ||
        studentGoals.isLoading,
    }
  }, [
    urlStudentId,
    enrichedRows,
    studentDetail.data,
    studentAttendance.data,
    studentAttendance.isLoading,
    studentNotes.data,
    studentNotes.isLoading,
    studentGoals.data,
    studentGoals.isLoading,
    classroomId,
    gradebook.assignments,
    gradeMap,
  ])

  async function handleAddNote(body: string) {
    if (!urlStudentId) return
    await createNote.mutateAsync({
      classroomId,
      studentId: urlStudentId,
      category: 'GENERAL',
      body,
    })
    toast.success(t('students.drawer.notesAddedToast'))
  }

  const status: WidgetStatus = studentsQuery.isError
    ? 'error'
    : studentsQuery.isPending
      ? 'loading'
      : 'ready'

  return (
    <>
      <StudentsContent
        classroomId={classroomId}
        search={search}
        onSearchChange={setSearch}
        sort={sort}
        onSortChange={setSort}
        status={status}
        rows={enrichedRows}
        hasMore={Boolean(studentsQuery.hasNextPage)}
        loadingMore={studentsQuery.isFetchingNextPage}
        onLoadMore={() => void studentsQuery.fetchNextPage()}
        onRetry={() => void studentsQuery.refetch()}
        onOpenAdd={() => setAddOpen(true)}
        onOpenBulk={() => setBulkOpen(true)}
        onRemoveStudent={(item) => void handleRemoveStudent(item)}
        selectedStudentId={urlStudentId}
        onSelectStudent={handleSelectStudent}
        drawerData={drawerData}
        isPhone={isPhone}
        addingNote={createNote.isPending}
        onAddNote={handleAddNote}
      />

      <AddStudentDialog
        classroomId={classroomId}
        open={addOpen}
        onOpenChange={setAddOpen}
      />
      <BulkAddDialog
        classroomId={classroomId}
        open={bulkOpen}
        onOpenChange={setBulkOpen}
      />
    </>
  )
}
