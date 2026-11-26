'use client'

import { useId, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useVirtualizer } from '@tanstack/react-virtual'
import type { Assignment, Grade, GradeCategory, RiskLevel, Student } from '@app/types'
import { Avatar, Card } from '@/components/desk'
import {
  gradeKey,
  heatTone,
  weightedAverage,
  type HeatmapThresholds,
} from '@/features/grades/gradebook-compute'
import { parsePasteGrid, parsePastedCell } from '@/features/grades/gradebook-paste'
import { routes } from '@/lib/routes'
import {
  columnAverage,
  groupVisibleAssignments,
  moveCell,
  parseScore,
  sortStudentsByAssignment,
  type GridMoveKey,
} from '../journal-keys'
import { ColumnHead } from './ColumnHead'
import { MarkCell } from './MarkCell'

const STUDENT_COL = 248
const COL_W = 132
const TOTAL_COL = 96
const ROW_H = 52

type ActiveCell = { studentId: string; assignmentId: string }

export function MarksGrid({
  classroomId,
  students,
  assignments,
  categories,
  gradeMap,
  flagged,
  thresholds,
  hidden,
  saved,
  failed,
  onHideColumn,
  onOpenAddColumn,
  onCommitCell,
  onBulkPaste,
  onInvalidScore,
}: {
  classroomId: string
  students: Student[]
  assignments: Assignment[]
  categories: GradeCategory[]
  gradeMap: Map<string, Grade>
  flagged: Map<string, RiskLevel>
  thresholds: HeatmapThresholds
  hidden: Set<string>
  saved: Set<string>
  failed: Set<string>
  onHideColumn: (assignmentId: string) => void
  onOpenAddColumn: () => void
  onCommitCell: (assignmentId: string, studentId: string, score: number | null) => void
  onBulkPaste: (rows: Array<{ assignmentId: string; studentId: string; score: number }>) => void
  onInvalidScore: (maxScore: number) => void
}) {
  const t = useTranslations('app')
  const gridId = useId()
  const [sort, setSort] = useState<{ assignmentId: string; dir: 'asc' | 'desc' } | null>(null)
  const [active, setActive] = useState<ActiveCell | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  const scrollRef = useRef<HTMLDivElement>(null)
  const skipBlurRef = useRef(false)

  const { visible: visibleAssignments, hasCategoryRow, groups } = useMemo(
    () =>
      groupVisibleAssignments(
        assignments,
        hidden,
        categories,
        t('journal.marks.uncategorized'),
      ),
    [assignments, hidden, categories, t],
  )

  const orderedStudents = useMemo(
    () => sortStudentsByAssignment(students, sort, gradeMap),
    [students, sort, gradeMap],
  )

  const colAverages = useMemo(() => {
    const map = new Map<string, ReturnType<typeof columnAverage>>()
    for (const a of visibleAssignments) {
      map.set(a.id, columnAverage(a.id, a.maxScore, students, gradeMap))
    }
    return map
  }, [visibleAssignments, students, gradeMap])

  const totals = useMemo(() => {
    const map = new Map<string, number | null>()
    for (const student of students) {
      map.set(student.id, weightedAverage(student.id, assignments, gradeMap, categories))
    }
    return map
  }, [students, assignments, gradeMap, categories])

  const rowVirtualizer = useVirtualizer({
    count: orderedStudents.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_H,
    overscan: 12,
    initialRect: { width: 960, height: 600 },
  })
  const virtualRows = rowVirtualizer.getVirtualItems()
  const activeId = active && visibleAssignments.some((a) => a.id === active.assignmentId)
    && virtualRows.some(({ index }) => orderedStudents[index]?.id === active.studentId)
    ? `${gridId}-${gradeKey(active.assignmentId, active.studentId)}`
    : undefined

  function focusGrid() {
    window.requestAnimationFrame(() => scrollRef.current?.focus())
  }

  function startEdit(seed?: string, overrideCell?: ActiveCell) {
    const target = overrideCell ?? active
    if (!target) return
    const assignment = visibleAssignments.find((a) => a.id === target.assignmentId)
    const student = orderedStudents.find((s) => s.id === target.studentId)
    if (!assignment || !student) return
    const current = gradeMap.get(gradeKey(assignment.id, student.id))?.score
    skipBlurRef.current = false
    setDraft(seed ?? (current === null || current === undefined ? '' : String(current)))
    setEditing(true)
  }

  function moveActive(key: GridMoveKey) {
    setActive((prev) => {
      const baseRow = prev ? orderedStudents.findIndex((s) => s.id === prev.studentId) : -1
      const baseCol = prev ? visibleAssignments.findIndex((a) => a.id === prev.assignmentId) : -1
      if (baseRow < 0 || baseCol < 0) {
        const s0 = orderedStudents[0]
        const a0 = visibleAssignments[0]
        return s0 && a0 ? { studentId: s0.id, assignmentId: a0.id } : prev
      }
      const next = moveCell(
        { row: baseRow, col: baseCol },
        key,
        { rows: orderedStudents.length, cols: visibleAssignments.length },
      )
      const s = orderedStudents[next.row]
      const a = visibleAssignments[next.col]
      if (!s || !a) return prev
      rowVirtualizer.scrollToIndex(next.row)
      const scroller = scrollRef.current
      if (scroller) {
        const start = next.col * COL_W
        const end = STUDENT_COL + start + COL_W
        if (start < scroller.scrollLeft) scroller.scrollLeft = start
        else if (end > scroller.scrollLeft + scroller.clientWidth) scroller.scrollLeft = end - scroller.clientWidth
      }
      return { studentId: s.id, assignmentId: a.id }
    })
  }

  function commit(rawValue: string, moveKey: GridMoveKey | null, restoreFocus = true) {
    if (!active) return
    const assignment = visibleAssignments.find((a) => a.id === active.assignmentId)
    const student = orderedStudents.find((s) => s.id === active.studentId)
    setEditing(false)
    if (!assignment || !student) return

    const parsed = parseScore(rawValue, assignment.maxScore)
    if (parsed === 'invalid') {
      onInvalidScore(assignment.maxScore)
      if (restoreFocus) focusGrid()
      return
    }

    onCommitCell(assignment.id, student.id, parsed)
    if (moveKey) moveActive(moveKey)
    if (restoreFocus) focusGrid()
  }

  function onGridKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (editing || event.target !== event.currentTarget) return
    if (!active) {
      if (
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight' ||
        event.key === 'Enter' ||
        event.key === 'F2'
      ) {
        event.preventDefault()
        const s0 = orderedStudents[0]
        const a0 = visibleAssignments[0]
        if (s0 && a0) setActive({ studentId: s0.id, assignmentId: a0.id })
      }
      return
    }

    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowDown':
      case 'ArrowLeft':
      case 'ArrowRight':
        event.preventDefault()
        moveActive(event.key)
        break
      case 'Enter':
      case 'F2':
        event.preventDefault()
        startEdit()
        break
      case 'Backspace':
      case 'Delete':
        event.preventDefault()
        commit('', null)
        break
      default:
        if (event.key.length === 1 && /[0-9.-]/.test(event.key)) {
          event.preventDefault()
          startEdit(event.key)
        }
    }
  }

  function onCellInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    event.stopPropagation()
    if (event.key === 'Enter') {
      event.preventDefault()
      skipBlurRef.current = true
      commit(draft, 'Enter')
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      skipBlurRef.current = true
      commit(draft, event.key)
    } else if (event.key === 'Tab') {
      event.preventDefault()
      skipBlurRef.current = true
      commit(draft, 'ArrowRight')
    } else if (event.key === 'Escape') {
      event.preventDefault()
      skipBlurRef.current = true
      setEditing(false)
      focusGrid()
    }
  }

  function onCellInputBlur() {
    if (skipBlurRef.current) {
      skipBlurRef.current = false
      return
    }
    commit(draft, null, false)
  }

  function onPaste(event: ClipboardEvent<HTMLDivElement>) {
    if (!active || editing) return
    const text = event.clipboardData.getData('text/plain')
    if (!text) return
    event.preventDefault()

    const baseRow = orderedStudents.findIndex((s) => s.id === active.studentId)
    const baseCol = visibleAssignments.findIndex((a) => a.id === active.assignmentId)
    if (baseRow < 0 || baseCol < 0) return

    const matrix = parsePasteGrid(text)
    const rows: Array<{ assignmentId: string; studentId: string; score: number }> = []
    matrix.forEach((line, dr) => {
      line.forEach((cell, dc) => {
        const assignment = visibleAssignments[baseCol + dc]
        const student = orderedStudents[baseRow + dr]
        if (!assignment || !student) return
        const parsed = parsePastedCell(cell)
        if (!parsed.write) return
        if (parsed.score < 0 || parsed.score > assignment.maxScore) return
        rows.push({ assignmentId: assignment.id, studentId: student.id, score: parsed.score })
      })
    })
    if (rows.length > 0) onBulkPaste(rows)
  }

  const gridWidth = STUDENT_COL + visibleAssignments.length * COL_W + TOTAL_COL

  return (
    <Card className="yd-j-grid-wrap">
      <div
        ref={scrollRef}
        tabIndex={0}
        role="grid"
        aria-label={t('journal.marks.gridLabel')}
        aria-activedescendant={activeId}
        aria-rowcount={orderedStudents.length + 1}
        onKeyDown={onGridKeyDown}
        onPaste={onPaste}
        className="yd-j-grid-scroll"
      >
        <div className="yd-j-grid-head" style={{ width: gridWidth }}>
          {hasCategoryRow ? (
            <div className="yd-j-grid-groups">
              <div className="yd-j-corner" style={{ width: STUDENT_COL }} />
              {groups.map((group, idx) => (
                <div
                  key={`${group.id}-${idx}`}
                  className="yd-j-grid-group"
                  style={{ width: group.span * COL_W }}
                >
                  <span>{group.name}</span>
                </div>
              ))}
              <div style={{ width: TOTAL_COL }} />
            </div>
          ) : null}

          <div className="yd-j-grid-cols" role="row" aria-rowindex={1}>
            <div className="yd-j-corner" role="columnheader" style={{ width: STUDENT_COL }}>
              {t('journal.marks.student')}
            </div>

            {visibleAssignments.map((assignment) => {
              const sorted = sort?.assignmentId === assignment.id ? sort.dir : undefined
              return (
                <ColumnHead
                  key={assignment.id}
                  assignment={assignment}
                  width={COL_W}
                  average={colAverages.get(assignment.id) ?? null}
                  sorted={sorted}
                  onSort={() =>
                    setSort((prev) =>
                      prev?.assignmentId === assignment.id && prev.dir === 'desc'
                        ? { assignmentId: assignment.id, dir: 'asc' }
                        : { assignmentId: assignment.id, dir: 'desc' },
                    )
                  }
                  onHide={() => onHideColumn(assignment.id)}
                  onAddColumn={onOpenAddColumn}
                />
              )
            })}

            <div
              className="yd-j-colhead yd-j-totalhead"
              role="columnheader"
              style={{ width: TOTAL_COL }}
            >
              {t('journal.marks.total')}
            </div>
          </div>
        </div>

        <div
          className="yd-j-grid-body"
          style={{ height: rowVirtualizer.getTotalSize(), width: gridWidth }}
        >
          {virtualRows.map((vr) => {
            const student = orderedStudents[vr.index]
            if (!student) return null
            const total = totals.get(student.id) ?? null
            const riskLevel = flagged.get(student.id)
            const riskLabel = riskLevel
              ? t('journal.marks.atRisk', { level: t(`students.risk.${riskLevel}`) })
              : null

            return (
              <div
                key={student.id}
                role="row"
                aria-rowindex={vr.index + 2}
                className="yd-j-grid-row"
                data-odd={vr.index % 2 === 1 ? '' : undefined}
                style={{ top: vr.start, height: ROW_H, width: gridWidth }}
              >
                <div
                  className="yd-j-student-cell"
                  role="rowheader"
                  style={{ width: STUDENT_COL }}
                >
                  <Avatar name={student.fullName} size="sm" />
                  <Link
                    href={routes.student(student.id, { classroomId })}
                    tabIndex={-1}
                    className="yd-j-student-link"
                    title={student.fullName}
                  >
                    {student.fullName}
                  </Link>
                  {riskLabel ? (
                    <span className="yd-j-risk-dot" title={riskLabel}>
                      <span className="yd-sr">{riskLabel}</span>
                    </span>
                  ) : null}
                </div>

                {visibleAssignments.map((assignment) => {
                  const key = gradeKey(assignment.id, student.id)
                  const grade = gradeMap.get(key)
                  const isActive =
                    active?.studentId === student.id && active?.assignmentId === assignment.id
                  const isCellEditing = isActive && editing
                  return (
                    <MarkCell
                      key={assignment.id}
                      id={`${gridId}-${key}`}
                      studentName={student.fullName}
                      assignmentTitle={assignment.title}
                      score={grade?.score}
                      maxScore={assignment.maxScore}
                      heat={heatTone(grade?.score, assignment.maxScore, thresholds)}
                      width={COL_W}
                      isActive={isActive}
                      isEditing={isCellEditing}
                      isSaved={saved.has(key)}
                      isFailed={failed.has(key)}
                      draft={draft}
                      onDraftChange={setDraft}
                      onInputKeyDown={onCellInputKeyDown}
                      onInputBlur={onCellInputBlur}
                      onMouseDown={() =>
                        setActive({ studentId: student.id, assignmentId: assignment.id })
                      }
                      onDoubleClick={() => {
                        const cell = { studentId: student.id, assignmentId: assignment.id }
                        setActive(cell)
                        startEdit(undefined, cell)
                      }}
                    />
                  )
                })}

                <div
                  className="yd-j-total-cell"
                  role="gridcell"
                  style={{ width: TOTAL_COL }}
                >
                  {total === null ? <span className="yd-j-cell-empty">—</span> : `${total}%`}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
