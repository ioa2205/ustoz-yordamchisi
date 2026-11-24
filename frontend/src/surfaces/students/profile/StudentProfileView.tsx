'use client'

import '@/styles/desk-students.css'
import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import type {
  Grade,
  LearningGoalStatus,
  Student,
  StudentNoteCategory,
} from '@app/types'
import { toast } from '@app/ui'
import { useConfirm } from '@/components/desk'
import { toPage } from '@/features/_shared/pagination'
import {
  latestPerStudent,
  riskDigestQuery,
} from '@/features/classrooms/class-pulse'
import { useClassroom } from '@/features/classrooms/hooks'
import { flattenGradebook, useGradebook } from '@/features/grades/hooks'
import { useInterventions } from '@/features/interventions/hooks'
import {
  useCreateCommunicationLog,
  useCreateGoal,
  useCreateStudentNote,
  useDeleteStudentNote,
  useStudent,
  useStudentAttendance,
  useStudentCommunication,
  useStudentGoals,
  useStudentNotes,
  useStudentStandards,
  useSuggestInterventions,
  useUpdateGoal,
} from '@/features/students/hooks'
import { api, call } from '@/lib/api/client'
import { isApiError } from '@/lib/api/error'
import type { ProfileResultItem, ProfileStandardItem } from './fixtures'
import type { GoalFormPayload } from './parts/GoalDialog'
import type { LogContactPayload } from './parts/LogContactDialog'
import { StudentProfileContent } from './StudentProfileContent'

export function StudentProfileView({
  studentId,
  classroomId,
}: {
  studentId: string
  classroomId?: string | undefined
}) {
  const t = useTranslations('app')
  const confirm = useConfirm()

  const studentQuery = useStudent(studentId)
  const [contactOpen, setContactOpen] = useState(false)
  const [goalOpen, setGoalOpen] = useState(false)
  const [suggestFailed, setSuggestFailed] = useState(false)

  const lookup = useQuery({
    queryKey: ['students', 'classes-of', studentId, studentQuery.data?.fullName ?? null],
    enabled: !classroomId && Boolean(studentQuery.data?.fullName),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const page = toPage<Student>(
        await call(
          api.GET('/students', {
            params: {
              query: {
                q: studentQuery.data!.fullName.slice(0, 120),
                limit: 20,
              },
            },
          }),
        ),
      )
      return page.items.find((row) => row.id === studentId)?.classrooms ?? []
    },
  })

  const classId = classroomId ?? lookup.data?.[0]?.id
  const classroomQuery = useClassroom(classId)
  const riskQuery = useQuery({
    ...riskDigestQuery(classId ?? '__none__'),
    enabled: Boolean(classId),
  })
  const gradebookQuery = useGradebook(classId)
  const attendanceQuery = useStudentAttendance(studentId)
  const notesQuery = useStudentNotes(studentId, classId)
  const goalsQuery = useStudentGoals(studentId)
  const commQuery = useStudentCommunication(studentId)
  const standardsQuery = useStudentStandards(studentId)
  const interventionsQuery = useInterventions(classId)

  const createNote = useCreateStudentNote(studentId)
  const deleteNote = useDeleteStudentNote(studentId)
  const createGoal = useCreateGoal(studentId)
  const updateGoal = useUpdateGoal(studentId)
  const createContact = useCreateCommunicationLog(studentId)
  const suggest = useSuggestInterventions()

  useEffect(() => {
    const jobStatus = suggest.job?.status
    if (jobStatus === 'completed') {
      toast.success(t('students.profile.suggestDoneToast'))
      setSuggestFailed(false)
      suggest.reset()
    } else if (jobStatus === 'failed') {
      setSuggestFailed(true)
      suggest.reset()
    }
  }, [suggest.job?.status, suggest, t])

  const myRisk = useMemo(
    () =>
      latestPerStudent(riskQuery.data?.items ?? []).find(
        (score) => score.studentId === studentId,
      ),
    [riskQuery.data, studentId],
  )
  const riskLevel = myRisk ? myRisk.level ?? myRisk.riskLevel : undefined

  const results = useMemo<ProfileResultItem[]>(() => {
    const { assignments, grades } = flattenGradebook(gradebookQuery.data?.pages)
    const byAssignment = new Map<string, Grade[]>()
    for (const grade of grades) {
      const bucket = byAssignment.get(grade.assignmentId) ?? []
      bucket.push(grade)
      byAssignment.set(grade.assignmentId, bucket)
    }
    return assignments
      .map((assignment) => {
        const rows = byAssignment.get(assignment.id) ?? []
        const all = rows.filter((g) => g.score !== null && g.score !== undefined)
        const grade = rows.find((g) => g.studentId === studentId)
        const pct =
          grade?.score !== null &&
          grade?.score !== undefined &&
          assignment.maxScore
            ? Math.round((grade.score / assignment.maxScore) * 100)
            : null
        const classAvg =
          all.length > 0 && assignment.maxScore
            ? Math.round(
                all.reduce(
                  (sum, g) => sum + ((g.score ?? 0) / assignment.maxScore) * 100,
                  0,
                ) / all.length,
              )
            : null
        return {
          assignment,
          grade,
          pct,
          classAvg,
          date: assignment.dueAt ?? grade?.updatedAt ?? assignment.createdAt ?? null,
        }
      })
      .sort((a, b) => Date.parse(b.date ?? '') - Date.parse(a.date ?? ''))
  }, [gradebookQuery.data, studentId])

  const classAttendance = useMemo(
    () =>
      (attendanceQuery.data ?? []).filter(
        (record) => !classId || record.classroomId === classId,
      ),
    [attendanceQuery.data, classId],
  )

  const standards = useMemo<ProfileStandardItem[]>(() => {
    const data = standardsQuery.data as
      | Array<Record<string, unknown>>
      | { standards?: Array<Record<string, unknown>> }
      | undefined
    const raw = Array.isArray(data)
      ? data
      : Array.isArray(data?.standards)
        ? data.standards
        : []
    return raw.map((item, idx) => {
      const level = item.masteryLevel ?? item.level
      return {
        id: typeof item.id === 'string' ? item.id : `std-${idx}`,
        code: typeof item.code === 'string' ? item.code : null,
        title: typeof item.title === 'string' ? item.title : null,
        masteryLevel: typeof level === 'string' ? level : null,
      }
    })
  }, [standardsQuery.data])

  const status: 'loading' | 'ready' | 'not-found' | 'error' = studentQuery.isError
    ? isApiError(studentQuery.error) &&
      (studentQuery.error.status === 404 || studentQuery.error.status === 403)
      ? 'not-found'
      : 'error'
    : studentQuery.isLoading
      ? 'loading'
      : 'ready'

  async function handleAddNote(category: StudentNoteCategory, body: string) {
    if (!classId) return
    await createNote.mutateAsync({
      classroomId: classId,
      studentId,
      category,
      body,
    })
    toast.success(t('students.profile.noteAddedToast'))
  }

  async function handleDeleteNote(noteId: string) {
    const ok = await confirm({
      title: t('students.profile.deleteNoteConfirm'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      closeLabel: t('common.close'),
      tone: 'danger',
    })
    if (!ok) return
    await deleteNote.mutateAsync(noteId)
    toast.success(t('students.profile.noteDeletedToast'))
  }

  async function handleCreateGoal(payload: GoalFormPayload) {
    if (!classId) return
    await createGoal.mutateAsync({
      classroomId: classId,
      title: payload.title,
      ...(payload.description ? { description: payload.description } : {}),
      ...(payload.dueAt ? { dueAt: payload.dueAt } : {}),
      progressPercentage: payload.progressPercentage,
      status: 'ACTIVE',
      milestones: [],
    })
    setGoalOpen(false)
    toast.success(t('students.profile.goalDialog.createdToast'))
  }

  function handleUpdateGoalStatus(goalId: string, nextStatus: LearningGoalStatus) {
    updateGoal.mutate(
      {
        id: goalId,
        body: {
          status: nextStatus,
          ...(nextStatus === 'ACHIEVED' ? { progressPercentage: 100 } : {}),
        },
      },
      {
        onSuccess: () => toast.success(t('students.profile.goalUpdatedToast')),
      },
    )
  }

  async function handleLogContact(payload: LogContactPayload) {
    await createContact.mutateAsync({
      studentId,
      ...(classId ? { classroomId: classId } : {}),
      channel: payload.channel,
      ...(payload.subject ? { subject: payload.subject } : {}),
      body: payload.body,
      actionItems: payload.actionItems,
    })
    setContactOpen(false)
    toast.success(t('students.profile.contactDialog.savedToast'))
  }

  function startSuggest() {
    setSuggestFailed(false)
    suggest.suggest(studentId, {
      onError: () => setSuggestFailed(true),
    })
  }

  const suggestBusy =
    suggest.isPending ||
    suggest.job?.status === 'queued' ||
    suggest.job?.status === 'active'

  return (
    <StudentProfileContent
      status={status}
      student={studentQuery.data ?? null}
      classroom={classroomQuery.data ?? null}
      classId={classId}
      lookingUpClass={lookup.isLoading}
      riskLevel={riskLevel}
      results={results}
      resultsLoading={gradebookQuery.isLoading}
      attendance={classAttendance}
      attendanceLoading={attendanceQuery.isLoading}
      standards={standards}
      interventions={interventionsQuery.data ?? []}
      interventionsLoading={interventionsQuery.isLoading}
      goals={goalsQuery.data ?? []}
      goalsLoading={goalsQuery.isLoading}
      notes={notesQuery.data ?? []}
      notesLoading={notesQuery.isLoading}
      communication={commQuery.data ?? []}
      communicationLoading={commQuery.isLoading}
      onRetry={() => void studentQuery.refetch()}
      suggestBusy={suggestBusy}
      suggestFailed={suggestFailed}
      onSuggestSupport={startSuggest}
      onRetrySuggest={() => {
        suggest.reset()
        startSuggest()
      }}
      addingNote={createNote.isPending}
      onAddNote={handleAddNote}
      onDeleteNote={(id) => void handleDeleteNote(id)}
      goalOpen={goalOpen}
      onGoalOpenChange={setGoalOpen}
      savingGoal={createGoal.isPending}
      onCreateGoal={handleCreateGoal}
      onUpdateGoalStatus={handleUpdateGoalStatus}
      contactOpen={contactOpen}
      onContactOpenChange={setContactOpen}
      savingContact={createContact.isPending}
      onLogContact={handleLogContact}
    />
  )
}
