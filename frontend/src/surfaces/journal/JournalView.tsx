'use client'

import '@/styles/desk-journal.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import type { AttendanceStatus, RiskLevel } from '@app/types'
import { toast } from '@app/ui'
import type { SaveStatus } from '@/components/desk'
import { useCreateAssignment } from '@/features/assignments/hooks'
import { useAttendanceRoster, useMonthlyAttendance, useUpsertAttendance } from '@/features/attendance/hooks'
import { useCalendarEvents } from '@/features/calendar/hooks'
import { isFlagged, latestPerStudent, riskDigestQuery } from '@/features/classrooms/class-pulse'
import {
  buildGradeMap,
  classifyEdit,
  DEFAULT_THRESHOLDS,
  gradeKey,
  type HeatmapThresholds,
} from '@/features/grades/gradebook-compute'
import {
  flattenGradebook,
  useBulkGrades,
  useGradeCategories,
  useGradebook,
  useUpdateGrade,
  useUpsertGrade,
} from '@/features/grades/hooks'
import { routes, type JournalView as JournalMode } from '@/lib/routes'
import { useNow } from '@/lib/time/useNow'
import {
  dateFromIsoDay,
  isoDayFromDate,
  isIsoDay,
  lessonDatePicks,
  loadHeatThresholds,
  saveHeatThresholds,
  shiftIsoDay,
} from './journal-keys'
import { JournalContent } from './JournalContent'
import type { AddColumnPayload } from './parts/AddColumnDialog'
import type { ReasonDialogResult } from './parts/ReasonDialog'

type PendingReason = {
  gradeId: string
  assignmentId: string
  studentId: string
  newScore: number | null
} | null

export function JournalView({
  classroomId,
  initialView,
  initialDate,
}: {
  classroomId: string
  initialView: JournalMode
  initialDate?: string | undefined
}) {
  const t = useTranslations('app')
  const router = useRouter()
  const searchParams = useSearchParams()
  const now = useNow()

  const rawView = searchParams.get('view')
  const mode: JournalMode =
    rawView === 'marks' || rawView === 'attendance' ? rawView : initialView

  const todayKey = now ? isoDayFromDate(now) : null
  const urlDate = searchParams.get('date') ?? undefined
  const explicitDate = isIsoDay(urlDate)
    ? urlDate
    : isIsoDay(initialDate)
      ? initialDate
      : undefined
  const [selectedDate, setSelectedDate] = useState<string | null>(() => explicitDate ?? null)
  const effectiveDate = explicitDate ?? selectedDate ?? todayKey ?? ''

  const [monthOpen, setMonthOpen] = useState(false)
  const [month, setMonth] = useState(() =>
    isIsoDay(explicitDate) ? explicitDate.slice(0, 7) : '',
  )
  const activeMonth = month || (effectiveDate ? effectiveDate.slice(0, 7) : '')

  // Attendance state
  const roster = useAttendanceRoster(
    mode === 'attendance' && effectiveDate ? classroomId : undefined,
    effectiveDate,
  )
  const monthly = useMonthlyAttendance(
    mode === 'attendance' && monthOpen && activeMonth ? classroomId : undefined,
    activeMonth,
  )
  const upsertAttendance = useUpsertAttendance(classroomId)
  const [rowSaves, setRowSaves] = useState<Map<string, SaveStatus>>(() => new Map())
  const rowTimersRef = useRef<Map<string, number>>(new Map())

  // Lesson date quick picks from Week calendar (±7 days around effectiveDate)
  const calendarWindow = useMemo(() => {
    if (!isIsoDay(effectiveDate)) {
      return { from: '', to: '', valid: false }
    }
    const start = dateFromIsoDay(shiftIsoDay(effectiveDate, -7))
    const end = dateFromIsoDay(shiftIsoDay(effectiveDate, 8))
    return {
      from: start.toISOString(),
      to: end.toISOString(),
      valid: true,
    }
  }, [effectiveDate])

  const calendarQuery = useCalendarEvents(
    { from: calendarWindow.from, to: calendarWindow.to, type: 'LESSON', limit: 60 },
    { enabled: mode === 'attendance' && calendarWindow.valid },
  )

  const lessonPicks = useMemo(() => {
    if (!isIsoDay(effectiveDate)) return []
    return lessonDatePicks(calendarQuery.data?.items ?? [], classroomId, effectiveDate, 6)
  }, [calendarQuery.data, classroomId, effectiveDate])

  // Marks state
  const gradebook = useGradebook(mode === 'marks' ? classroomId : undefined)
  const categoriesQuery = useGradeCategories(mode === 'marks' ? classroomId : undefined)
  const riskQuery = useQuery({
    ...riskDigestQuery(classroomId),
    enabled: mode === 'marks',
  })
  const upsertGrade = useUpsertGrade(classroomId)
  const updateGrade = useUpdateGrade(classroomId)
  const bulkGrades = useBulkGrades(classroomId)
  const createAssignment = useCreateAssignment(classroomId)

  useEffect(() => {
    if (mode === 'marks' && gradebook.hasNextPage && !gradebook.isFetchingNextPage) {
      void gradebook.fetchNextPage()
    }
  }, [mode, gradebook])

  const [thresholds, setThresholds] = useState<HeatmapThresholds>(DEFAULT_THRESHOLDS)
  useEffect(() => {
    setThresholds(loadHeatThresholds())
  }, [])

  function handleThresholdsChange(next: HeatmapThresholds) {
    setThresholds(next)
    saveHeatThresholds(next)
  }

  const [savedCells, setSavedCells] = useState<Set<string>>(() => new Set())
  const [failedCells, setFailedCells] = useState<Set<string>>(() => new Set())
  const [addColumnOpen, setAddColumnOpen] = useState(false)
  const [reasonTarget, setReasonTarget] = useState<PendingReason>(null)

  useEffect(() => {
    const timers = rowTimersRef.current
    return () => {
      for (const timer of timers.values()) window.clearTimeout(timer)
      timers.clear()
    }
  }, [])

  function setRowSave(studentId: string, status: SaveStatus) {
    const existingTimer = rowTimersRef.current.get(studentId)
    if (existingTimer) {
      window.clearTimeout(existingTimer)
      rowTimersRef.current.delete(studentId)
    }
    setRowSaves((prev) => {
      const next = new Map(prev)
      if (status === 'idle') next.delete(studentId)
      else next.set(studentId, status)
      return next
    })
    if (status === 'saved') {
      const timer = window.setTimeout(() => {
        setRowSaves((prev) => {
          const next = new Map(prev)
          if (next.get(studentId) === 'saved') next.delete(studentId)
          return next
        })
        rowTimersRef.current.delete(studentId)
      }, 2400)
      rowTimersRef.current.set(studentId, timer)
    }
  }

  function markCellFailed(key: string, isFailed: boolean) {
    setFailedCells((prev) => {
      const next = new Set(prev)
      if (isFailed) next.add(key)
      else next.delete(key)
      return next
    })
  }

  function flashCellSaved(key: string) {
    setSavedCells((prev) => new Set(prev).add(key))
    window.setTimeout(() => {
      setSavedCells((prev) => {
        const next = new Set(prev)
        next.delete(key)
        return next
      })
    }, 1000)
  }

  const { students, assignments, grades } = useMemo(
    () => flattenGradebook(gradebook.data?.pages),
    [gradebook.data],
  )
  const gradeMap = useMemo(() => buildGradeMap(grades), [grades])
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data])

  const flagged = useMemo(() => {
    const map = new Map<string, RiskLevel>()
    for (const score of latestPerStudent(riskQuery.data?.items ?? [])) {
      if (isFlagged(score)) map.set(score.studentId, score.level ?? score.riskLevel)
    }
    return map
  }, [riskQuery.data])

  function handleModeChange(nextMode: JournalMode) {
    const dateParam = nextMode === 'attendance' && isIsoDay(effectiveDate) ? effectiveDate : undefined
    router.replace(
      routes.classJournal(classroomId, {
        view: nextMode,
        ...(dateParam ? { date: dateParam } : {}),
      }),
      { scroll: false },
    )
  }

  function handleDateChange(nextDate: string) {
    setSelectedDate(nextDate)
    setRowSaves(new Map())
    router.replace(
      routes.classJournal(classroomId, {
        view: 'attendance',
        date: nextDate,
      }),
      { scroll: false },
    )
  }

  function handleSelectAttendance(studentId: string, status: AttendanceStatus) {
    if (!isIsoDay(effectiveDate)) return
    setRowSave(studentId, 'saving')
    upsertAttendance.mutate(
      { date: effectiveDate, entries: [{ studentId, status }] },
      {
        onSuccess: () => setRowSave(studentId, 'saved'),
        onError: () => {
          setRowSave(studentId, 'failed')
          toast.error(t('journal.attendance.saveErrorToast'))
        },
      },
    )
  }

  function handleMarkAllPresent() {
    if (!isIsoDay(effectiveDate)) return
    const entries = roster.data?.roster ?? []
    if (entries.length === 0) return
    for (const entry of entries) setRowSave(entry.studentId, 'saving')
    upsertAttendance.mutate(
      {
        date: effectiveDate,
        entries: entries.map((entry) => ({ studentId: entry.studentId, status: 'PRESENT' })),
      },
      {
        onSuccess: () => {
          for (const entry of entries) setRowSave(entry.studentId, 'saved')
          toast.success(t('journal.attendance.savedAllToast'))
        },
        onError: () => {
          for (const entry of entries) setRowSave(entry.studentId, 'failed')
          toast.error(t('journal.attendance.saveErrorToast'))
        },
      },
    )
  }

  function handleCommitMark(assignmentId: string, studentId: string, score: number | null) {
    const key = gradeKey(assignmentId, studentId)
    const existing = gradeMap.get(key)
    const action = classifyEdit(existing?.score, score)
    if (action === 'noop') return
    if (action === 'reason' && existing) {
      setReasonTarget({
        gradeId: existing.id,
        assignmentId,
        studentId,
        newScore: score,
      })
      return
    }
    markCellFailed(key, false)
    upsertGrade.mutate(
      { assignmentId, studentId, score },
      {
        onError: () => markCellFailed(key, true),
        onSuccess: () => flashCellSaved(key),
      },
    )
  }

  function handleConfirmReason(result: ReasonDialogResult) {
    if (!reasonTarget) return
    const target = reasonTarget
    const key = gradeKey(target.assignmentId, target.studentId)
    markCellFailed(key, false)
    setReasonTarget(null)

    if (target.gradeId.startsWith('optimistic:')) {
      upsertGrade.mutate(
        {
          assignmentId: target.assignmentId,
          studentId: target.studentId,
          score: target.newScore,
          ...(result.note ? { feedback: result.note } : {}),
        },
        {
          onError: () => markCellFailed(key, true),
          onSuccess: () => flashCellSaved(key),
        },
      )
      return
    }

    updateGrade.mutate(
      {
        id: target.gradeId,
        assignmentId: target.assignmentId,
        studentId: target.studentId,
        score: target.newScore,
        feedback: result.note || undefined,
        reason: result.reason,
      },
      {
        onError: () => markCellFailed(key, true),
        onSuccess: () => flashCellSaved(key),
      },
    )
  }

  function handleBulkPaste(
    rows: Array<{ assignmentId: string; studentId: string; score: number }>,
  ) {
    bulkGrades.mutate(rows, {
      onSuccess: () => {
        for (const row of rows) {
          flashCellSaved(gradeKey(row.assignmentId, row.studentId))
        }
        toast.success(t('journal.marks.pasteToast', { count: rows.length }))
      },
    })
  }

  async function handleCreateColumn(payload: AddColumnPayload) {
    try {
      await createAssignment.mutateAsync({ ...payload })
      setAddColumnOpen(false)
      toast.success(t('journal.addColumn.createdToast'))
    } catch {
      /* global mutation error handler surfaces API errors */
    }
  }

  const attendanceStatus: 'loading' | 'error' | 'ready' = !effectiveDate
    ? 'loading'
    : roster.isError
      ? 'error'
      : roster.isLoading
        ? 'loading'
        : 'ready'

  const marksStatus: 'loading' | 'error' | 'ready' = gradebook.isError
    ? 'error'
    : gradebook.isLoading
      ? 'loading'
      : 'ready'

  const marksSave = [upsertGrade, updateGrade, bulkGrades].reduce((latest, current) =>
    current.submittedAt > latest.submittedAt ? current : latest,
  )
  const save = mode === 'attendance' ? upsertAttendance : marksSave
  const saveStatus: SaveStatus = save.isPending
    ? 'saving'
    : save.isError
      ? 'failed'
      : save.isSuccess
        ? 'saved'
        : 'idle'

  return (
    <JournalContent
      classroomId={classroomId}
      mode={mode}
      onModeChange={handleModeChange}
      date={effectiveDate}
      todayKey={todayKey}
      onDateChange={handleDateChange}
      month={activeMonth}
      monthOpen={monthOpen}
      onMonthOpenChange={setMonthOpen}
      onMonthChange={setMonth}
      monthlyData={monthly.data}
      lessonPicks={lessonPicks}
      attendanceStatus={attendanceStatus}
      attendanceEntries={roster.data?.roster ?? []}
      saveStatus={saveStatus}
      rowSaves={rowSaves}
      onSelectAttendance={handleSelectAttendance}
      onMarkAllPresent={handleMarkAllPresent}
      onRetryAttendance={() => void roster.refetch()}
      marksStatus={marksStatus}
      students={students}
      assignments={assignments}
      categories={categories}
      grades={grades}
      flagged={flagged}
      thresholds={thresholds}
      onThresholdsChange={handleThresholdsChange}
      savedCells={savedCells}
      failedCells={failedCells}
      onCommitMark={handleCommitMark}
      onBulkPaste={handleBulkPaste}
      onInvalidScore={(maxScore) => toast.error(t('journal.marks.scoreRange', { max: maxScore }))}
      onRetryMarks={() => void gradebook.refetch()}
      addColumnOpen={addColumnOpen}
      onAddColumnOpenChange={setAddColumnOpen}
      addingColumn={createAssignment.isPending}
      onCreateColumn={handleCreateColumn}
      reasonOpen={reasonTarget !== null}
      onReasonOpenChange={(open) => {
        if (!open) setReasonTarget(null)
      }}
      onConfirmReason={handleConfirmReason}
    />
  )
}
