'use client'

import '@/styles/desk-classes.css'
import '@/styles/desk-journal.css'
import { useState } from 'react'
import { toast } from '@app/ui'
import type { Assignment, AttendanceRosterEntry, AttendanceStatus, Grade } from '@app/types'
import type { SaveStatus } from '@/components/desk'
import {
  classifyEdit,
  DEFAULT_THRESHOLDS,
  gradeKey,
  type HeatmapThresholds,
} from '@/features/grades/gradebook-compute'
import type { JournalView as JournalMode } from '@/lib/routes'
import { PREVIEW_CLASSROOMS } from '@/surfaces/classes/fixtures'
import { ClassFrameChrome } from '@/surfaces/classes/frame/ClassFrameChrome'
import {
  PREVIEW_ASSIGNMENTS,
  PREVIEW_CATEGORIES,
  PREVIEW_FLAGGED,
  PREVIEW_GRADES,
  PREVIEW_JOURNAL_STUDENTS,
  PREVIEW_LESSON_PICKS,
  PREVIEW_MONTHLY_ATTENDANCE,
  PREVIEW_ROSTER_DONE,
  PREVIEW_ROSTER_PARTIAL,
  type JournalPreviewState,
} from '@/surfaces/journal/fixtures'
import { JournalContent } from '@/surfaces/journal/JournalContent'
import type { AddColumnPayload } from '@/surfaces/journal/parts/AddColumnDialog'
import type { ReasonDialogResult } from '@/surfaces/journal/parts/ReasonDialog'

export function JournalPreview({ state }: { state: JournalPreviewState }) {
  const classroom = PREVIEW_CLASSROOMS[0]!
  const initialMode: JournalMode =
    state === 'marks' || state === 'marks-phone' ? 'marks' : 'attendance'

  const [mode, setMode] = useState<JournalMode>(initialMode)
  const [date, setDate] = useState('2026-11-23')
  const [month, setMonth] = useState('2026-11')
  const [monthOpen, setMonthOpen] = useState(false)

  const [entries, setEntries] = useState<AttendanceRosterEntry[]>(() =>
    state === 'empty'
      ? []
      : state === 'attendance-done'
        ? PREVIEW_ROSTER_DONE
        : PREVIEW_ROSTER_PARTIAL,
  )
  const [rowSaves, setRowSaves] = useState<Map<string, SaveStatus>>(() =>
    state === 'attendance-done' ? new Map([['stu-8', 'saved']]) : new Map(),
  )

  const [assignments, setAssignments] = useState<Assignment[]>(() =>
    state === 'empty' ? [] : PREVIEW_ASSIGNMENTS,
  )
  const [grades, setGrades] = useState<Grade[]>(() =>
    state === 'empty' ? [] : PREVIEW_GRADES,
  )
  const [thresholds, setThresholds] = useState<HeatmapThresholds>(DEFAULT_THRESHOLDS)
  const [savedCells, setSavedCells] = useState<Set<string>>(() => new Set())
  const [addColumnOpen, setAddColumnOpen] = useState(false)
  const [pendingReason, setPendingReason] = useState<{
    assignmentId: string
    studentId: string
    newScore: number | null
  } | null>(null)

  const students = state === 'empty' ? [] : PREVIEW_JOURNAL_STUDENTS

  function onSelectAttendance(studentId: string, status: AttendanceStatus) {
    setEntries((prev) =>
      prev.map((row) => (row.studentId === studentId ? { ...row, status } : row)),
    )
    setRowSaves((prev) => new Map(prev).set(studentId, 'saved'))
  }

  function onMarkAllPresent() {
    setEntries((prev) => prev.map((row) => ({ ...row, status: 'PRESENT' })))
    setRowSaves(new Map(entries.map((row) => [row.studentId, 'saved'])))
  }

  function applyMark(assignmentId: string, studentId: string, score: number | null) {
    setGrades((prev) => {
      const idx = prev.findIndex(
        (g) => g.assignmentId === assignmentId && g.studentId === studentId,
      )
      if (idx >= 0) {
        return prev.map((g, i) => (i === idx ? { ...g, score } : g))
      }
      return [
        ...prev,
        {
          id: `g-${Date.now()}`,
          assignmentId,
          studentId,
          score,
          feedback: null,
          createdAt: '',
          updatedAt: '',
        },
      ]
    })
    setSavedCells((prev) => new Set(prev).add(gradeKey(assignmentId, studentId)))
  }

  function onCommitMark(assignmentId: string, studentId: string, score: number | null) {
    const existing = grades.find(
      (g) => g.assignmentId === assignmentId && g.studentId === studentId,
    )
    const action = classifyEdit(existing?.score, score)
    if (action === 'noop') return
    if (action === 'reason') {
      setPendingReason({ assignmentId, studentId, newScore: score })
      return
    }
    applyMark(assignmentId, studentId, score)
  }

  function onConfirmReason(_result: ReasonDialogResult) {
    if (!pendingReason) return
    applyMark(pendingReason.assignmentId, pendingReason.studentId, pendingReason.newScore)
    setPendingReason(null)
  }

  function onCreateColumn(payload: AddColumnPayload) {
    const created: Assignment = {
      id: `asg-${Date.now()}`,
      classroomId: classroom.id,
      topicId: null,
      categoryId: payload.categoryId ?? null,
      title: payload.title,
      description: null,
      type: payload.type,
      maxScore: payload.maxScore,
      assignedAt: '2026-11-23T09:00:00.000Z',
      dueAt: payload.dueAt ?? null,
      isPublished: payload.isPublished,
      standardIds: [],
      createdAt: '2026-11-23T09:00:00.000Z',
      updatedAt: '2026-11-23T09:00:00.000Z',
    }
    setAssignments((prev) => [...prev, created])
    setAddColumnOpen(false)
    toast.success('Column added (preview)')
  }

  return (
    <ClassFrameChrome
      classroomId={classroom.id}
      classroom={classroom}
      studentCount={students.length}
      classes={PREVIEW_CLASSROOMS}
      pathname={`/app/classes/${classroom.id}/journal`}
      todayKey="2026-11-23"
      status="ready"
      onRetry={() => {}}
      onEdit={() => toast.info('Edit class (preview)')}
      onArchiveToggle={() => toast.info('Archive toggled (preview)')}
      onDelete={() => toast.info('Delete requested (preview)')}
    >
      <JournalContent
        classroomId={classroom.id}
        mode={mode}
        onModeChange={setMode}
        forcePhone={state === 'marks-phone'}
        date={date}
        todayKey="2026-11-23"
        onDateChange={setDate}
        month={month}
        monthOpen={monthOpen}
        onMonthOpenChange={setMonthOpen}
        onMonthChange={setMonth}
        monthlyData={PREVIEW_MONTHLY_ATTENDANCE}
        lessonPicks={state === 'empty' ? [] : PREVIEW_LESSON_PICKS}
        attendanceStatus="ready"
        attendanceEntries={entries}
        attendanceSaveStatus={state === 'attendance-done' ? 'saved' : 'idle'}
        rowSaves={rowSaves}
        onSelectAttendance={onSelectAttendance}
        onMarkAllPresent={onMarkAllPresent}
        onRetryAttendance={() => {}}
        marksStatus="ready"
        students={students}
        assignments={assignments}
        categories={PREVIEW_CATEGORIES}
        grades={grades}
        flagged={PREVIEW_FLAGGED}
        thresholds={thresholds}
        onThresholdsChange={setThresholds}
        savedCells={savedCells}
        failedCells={new Set()}
        onCommitMark={onCommitMark}
        onBulkPaste={(rows) => {
          for (const row of rows) applyMark(row.assignmentId, row.studentId, row.score)
        }}
        onInvalidScore={(maxScore) => toast.error(`Enter a score from 0 to ${maxScore}.`)}
        onRetryMarks={() => {}}
        addColumnOpen={addColumnOpen}
        onAddColumnOpenChange={setAddColumnOpen}
        addingColumn={false}
        onCreateColumn={onCreateColumn}
        reasonOpen={pendingReason !== null}
        onReasonOpenChange={(open) => {
          if (!open) setPendingReason(null)
        }}
        onConfirmReason={onConfirmReason}
      />
    </ClassFrameChrome>
  )
}
