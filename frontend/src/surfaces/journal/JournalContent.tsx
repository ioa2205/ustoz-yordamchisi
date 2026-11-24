'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useHotkeys } from 'react-hotkeys-hook'
import { ClipboardList, Plus, Users } from 'lucide-react'
import type {
  Assignment,
  AttendanceRosterEntry,
  AttendanceStatus,
  Grade,
  GradeCategory,
  RiskLevel,
  Student,
} from '@app/types'
import {
  Button,
  Card,
  Dialog,
  Empty,
  Kbd,
  LinkButton,
  LoadingRows,
  Problem,
  type SaveStatus,
} from '@/components/desk'
import type { DayAttendance } from '@/features/attendance/hooks'
import {
  buildGradeMap,
  weightedAverage,
  type HeatmapThresholds,
} from '@/features/grades/gradebook-compute'
import { routes, type JournalView as JournalMode } from '@/lib/routes'
import {
  countAttendance,
  groupVisibleAssignments,
  type LessonDatePick,
} from './journal-keys'
import { AddColumnDialog, type AddColumnPayload } from './parts/AddColumnDialog'
import { AttendanceList } from './parts/AttendanceList'
import { JournalToolbar } from './parts/JournalToolbar'
import { MarksGrid } from './parts/MarksGrid'
import { MarksPhone } from './parts/MarksPhone'
import { ReasonDialog, type ReasonDialogResult } from './parts/ReasonDialog'

export function JournalContent({
  classroomId,
  mode,
  onModeChange,
  forcePhone,
  // Attendance
  date,
  todayKey,
  onDateChange,
  month,
  monthOpen,
  onMonthOpenChange,
  onMonthChange,
  monthlyData,
  lessonPicks,
  attendanceStatus,
  attendanceEntries,
  attendanceSaveStatus,
  rowSaves,
  onSelectAttendance,
  onMarkAllPresent,
  onRetryAttendance,
  // Marks
  marksStatus,
  students,
  assignments,
  categories,
  grades,
  flagged,
  thresholds,
  onThresholdsChange,
  savedCells,
  failedCells,
  onCommitMark,
  onBulkPaste,
  onInvalidScore,
  onRetryMarks,
  addColumnOpen,
  onAddColumnOpenChange,
  addingColumn,
  onCreateColumn,
  reasonOpen,
  onReasonOpenChange,
  onConfirmReason,
}: {
  classroomId: string
  mode: JournalMode
  onModeChange: (next: JournalMode) => void
  forcePhone?: boolean | undefined
  date: string
  todayKey: string | null
  onDateChange: (nextDate: string) => void
  month: string
  monthOpen: boolean
  onMonthOpenChange: (open: boolean) => void
  onMonthChange: (nextMonth: string) => void
  monthlyData: Record<string, DayAttendance> | undefined
  lessonPicks: LessonDatePick[]
  attendanceStatus: 'loading' | 'error' | 'ready'
  attendanceEntries: AttendanceRosterEntry[]
  attendanceSaveStatus: SaveStatus
  rowSaves: ReadonlyMap<string, SaveStatus>
  onSelectAttendance: (studentId: string, status: AttendanceStatus) => void
  onMarkAllPresent: () => void
  onRetryAttendance: () => void
  marksStatus: 'loading' | 'error' | 'ready'
  students: Student[]
  assignments: Assignment[]
  categories: GradeCategory[]
  grades: Grade[]
  flagged: Map<string, RiskLevel>
  thresholds: HeatmapThresholds
  onThresholdsChange: (next: HeatmapThresholds) => void
  savedCells: Set<string>
  failedCells: Set<string>
  onCommitMark: (assignmentId: string, studentId: string, score: number | null) => void
  onBulkPaste: (rows: Array<{ assignmentId: string; studentId: string; score: number }>) => void
  onInvalidScore: (maxScore: number) => void
  onRetryMarks: () => void
  addColumnOpen: boolean
  onAddColumnOpenChange: (open: boolean) => void
  addingColumn: boolean
  onCreateColumn: (payload: AddColumnPayload) => Promise<void> | void
  reasonOpen: boolean
  onReasonOpenChange: (open: boolean) => void
  onConfirmReason: (result: ReasonDialogResult) => void
}) {
  const t = useTranslations('app')
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(() => new Set())
  const [shortcutsOpen, setShortcutsOpen] = useState(false)

  useHotkeys(
    'shift+/',
    () => {
      if (mode === 'marks') setShortcutsOpen((prev) => !prev)
    },
    [mode],
  )

  const attendanceCounts = useMemo(
    () => countAttendance(attendanceEntries),
    [attendanceEntries],
  )

  const gradeMap = useMemo(() => buildGradeMap(grades), [grades])

  const { visible: visibleAssignments } = useMemo(
    () =>
      groupVisibleAssignments(
        assignments,
        hiddenColumns,
        categories,
        t('journal.marks.uncategorized'),
      ),
    [assignments, hiddenColumns, categories, t],
  )

  const classAverage = useMemo(() => {
    if (students.length === 0 || assignments.length === 0) return null
    const values: number[] = []
    for (const student of students) {
      const avg = weightedAverage(student.id, assignments, gradeMap, categories)
      if (avg !== null) values.push(avg)
    }
    if (values.length === 0) return null
    return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length)
  }, [students, assignments, gradeMap, categories])

  function hideColumn(assignmentId: string) {
    setHiddenColumns((prev) => {
      const next = new Set(prev)
      next.add(assignmentId)
      return next
    })
  }

  let body: React.ReactNode
  if (mode === 'attendance') {
    body = (
      <AttendanceList
        classroomId={classroomId}
        status={attendanceStatus}
        entries={attendanceEntries}
        rowSaves={rowSaves}
        onSelectStatus={onSelectAttendance}
        onRetry={onRetryAttendance}
      />
    )
  } else if (marksStatus === 'loading') {
    body = (
      <Card>
        <LoadingRows rows={6} label={t('common.loading')} />
      </Card>
    )
  } else if (marksStatus === 'error') {
    body = (
      <Card>
        <Problem
          title={t('journal.marks.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetryMarks}
        />
      </Card>
    )
  } else if (students.length === 0) {
    body = (
      <Card>
        <Empty
          icon={<Users size={22} strokeWidth={1.75} />}
          title={t('journal.marks.noStudentsTitle')}
          body={t('journal.marks.noStudentsBody')}
          action={
            <LinkButton tone="primary" href={routes.classStudents(classroomId)}>
              {t('journal.attendance.goToStudents')}
            </LinkButton>
          }
        />
      </Card>
    )
  } else if (visibleAssignments.length === 0) {
    body = (
      <Card>
        <Empty
          icon={<ClipboardList size={22} strokeWidth={1.75} />}
          title={t('journal.marks.noAssignmentsTitle')}
          body={t('journal.marks.noAssignmentsBody')}
          action={
            <Button
              tone="primary"
              icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
              onClick={() => onAddColumnOpenChange(true)}
            >
              {t('journal.marks.addColumn')}
            </Button>
          }
        />
      </Card>
    )
  } else {
    body = (
      <>
        <MarksGrid
          classroomId={classroomId}
          students={students}
          assignments={assignments}
          categories={categories}
          gradeMap={gradeMap}
          flagged={flagged}
          thresholds={thresholds}
          hidden={hiddenColumns}
          saved={savedCells}
          failed={failedCells}
          onHideColumn={hideColumn}
          onOpenAddColumn={() => onAddColumnOpenChange(true)}
          onCommitCell={onCommitMark}
          onBulkPaste={onBulkPaste}
          onInvalidScore={onInvalidScore}
        />
        <MarksPhone
          classroomId={classroomId}
          students={students}
          assignments={visibleAssignments}
          categories={categories}
          gradeMap={gradeMap}
          flagged={flagged}
          thresholds={thresholds}
          saved={savedCells}
          failed={failedCells}
          onCommitCell={onCommitMark}
          onInvalidScore={onInvalidScore}
        />
      </>
    )
  }

  return (
    <section
      className="yd-journal"
      data-force-phone={forcePhone ? 'true' : undefined}
      aria-label={t('classes.tabs.journal')}
    >
      <JournalToolbar
        mode={mode}
        onModeChange={onModeChange}
        date={date}
        todayKey={todayKey}
        onDateChange={onDateChange}
        month={month}
        monthOpen={monthOpen}
        onMonthOpenChange={onMonthOpenChange}
        onMonthChange={onMonthChange}
        monthlyData={monthlyData}
        lessonPicks={lessonPicks}
        attendanceCounts={attendanceCounts}
        attendanceSaveStatus={attendanceSaveStatus}
        attendanceDisabled={attendanceStatus !== 'ready' || attendanceEntries.length === 0}
        onMarkAllPresent={onMarkAllPresent}
        classAverage={classAverage}
        assignmentsCount={assignments.length}
        flaggedCount={flagged.size}
        hiddenCount={hiddenColumns.size}
        onShowAllColumns={() => setHiddenColumns(new Set())}
        thresholds={thresholds}
        onThresholdsChange={onThresholdsChange}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenAddColumn={() => onAddColumnOpenChange(true)}
      />

      {body}

      <AddColumnDialog
        open={addColumnOpen}
        onOpenChange={onAddColumnOpenChange}
        categories={categories}
        busy={addingColumn}
        onSubmit={onCreateColumn}
      />

      <ReasonDialog
        open={reasonOpen}
        onOpenChange={onReasonOpenChange}
        onConfirm={onConfirmReason}
      />

      <Dialog
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
        size="sm"
        title={t('journal.marks.shortcuts')}
        closeLabel={t('kit.close')}
      >
        <ul className="yd-j-kbd-list">
          <ShortcutRow keys={['↑', '↓', '←', '→']} label={t('journal.marks.kbd.navigate')} />
          <ShortcutRow keys={['Enter', 'F2']} label={t('journal.marks.kbd.edit')} />
          <ShortcutRow keys={['Enter', 'Tab']} label={t('journal.marks.kbd.commit')} />
          <ShortcutRow keys={['Esc']} label={t('journal.marks.kbd.cancel')} />
          <ShortcutRow keys={['Ctrl/⌘', 'V']} label={t('journal.marks.kbd.paste')} />
          <ShortcutRow keys={['Backspace']} label={t('journal.marks.kbd.delete')} />
        </ul>
      </Dialog>
    </section>
  )
}

function ShortcutRow({ keys, label }: { keys: string[]; label: string }) {
  return (
    <li>
      <span>{label}</span>
      <span className="yd-j-kbd-keys">
        {keys.map((key) => (
          <Kbd key={key}>{key}</Kbd>
        ))}
      </span>
    </li>
  )
}
