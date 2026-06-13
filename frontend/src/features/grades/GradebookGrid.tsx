'use client'

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useHotkeys } from 'react-hotkeys-hook'
import { motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, Keyboard, Plus, SlidersHorizontal } from 'lucide-react'
import type { RiskScore, Student } from '@app/types'
import {
  AppButton,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  Popover,
  PopoverContent,
  PopoverTrigger,
  cn,
} from '@app/ui'
import { spring } from '@/lib/motion'
import {
  flattenGradebook,
  useBulkGrades,
  useGradebook,
  useGradeCategories,
  useUpdateGrade,
  useUpsertGrade,
} from './hooks'
import { useRiskScores } from '@/features/interventions/hooks'
import { AssignmentDialog } from '@/features/assignments/AssignmentDialog'
import { RiskScoreBadge } from '@/features/_shared/RiskScoreBadge'
import { getFromCacheList } from '@/features/_shared/format'
import { GradebookCards } from './GradebookCards'
import { parsePasteGrid, parsePastedCell, parseScore } from './gradebook-paste'
import {
  buildGradeMap,
  classifyEdit,
  DEFAULT_THRESHOLDS,
  gradeKey,
  heatClass,
  weightedAverage,
  type HeatmapThresholds,
} from './gradebook-compute'
import { ReasonModal, type ReasonResult } from './ReasonModal'

const STUDENT_COL = 224
const COL = 104
const TOTAL_COL = 88
const ROW_H = 40
const GROUP_H = 26

// Identify the active cell by stable ids, never by row/column index: sorting a
// column or hiding one reorders `orderedStudents`/`visibleAssignments`, so an
// index-based selection would silently point at a different student/assignment
// and an edit could land on the wrong cell.
type Active = { studentId: string; assignmentId: string }
type ReasonState = {
  gradeId: string
  assignmentId: string
  studentId: string
  newScore: number | null
} | null

export function GradebookGrid({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.gradebook')
  const tc = useTranslations('classroom.common')
  const tabs = useTranslations('classroom.tabs')
  const reduce = useReducedMotion()
  const gradebook = useGradebook(classroomId)
  const categoriesQuery = useGradeCategories(classroomId)
  const riskQuery = useRiskScores(classroomId)
  const upsert = useUpsertGrade(classroomId)
  const updateGrade = useUpdateGrade(classroomId)
  const bulk = useBulkGrades(classroomId)

  // Auto-load every gradebook page (paginated by student) into one matrix.
  useEffect(() => {
    if (gradebook.hasNextPage && !gradebook.isFetchingNextPage) void gradebook.fetchNextPage()
  }, [gradebook.hasNextPage, gradebook.isFetchingNextPage, gradebook])

  const { students, assignments, grades } = useMemo(
    () => flattenGradebook(gradebook.data?.pages),
    [gradebook.data],
  )
  const gradeMap = useMemo(() => buildGradeMap(grades), [grades])
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data])
  const riskByStudent = useMemo(() => {
    const m = new Map<string, RiskScore>()
    for (const r of getFromCacheList<RiskScore>(riskQuery.data?.pages)) m.set(r.studentId, r)
    return m
  }, [riskQuery.data])

  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [sort, setSort] = useState<{ assignmentId: string; dir: 'asc' | 'desc' } | null>(null)
  const [thresholds, setThresholds] = useState<HeatmapThresholds>(DEFAULT_THRESHOLDS)
  const [active, setActive] = useState<Active | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [failed, setFailed] = useState<Set<string>>(new Set())
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [helpOpen, setHelpOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [reason, setReason] = useState<ReasonState>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  // When an edit ends via a key (Enter/Tab/Escape) we've already handled the
  // commit/cancel — the resulting input unmount must NOT re-commit on blur.
  const skipBlurRef = useRef(false)

  // Persisted heat-map thresholds (no backend field).
  useEffect(() => {
    try {
      const raw = localStorage.getItem('gradebook-heat-thresholds')
      if (raw) setThresholds({ ...DEFAULT_THRESHOLDS, ...JSON.parse(raw) })
    } catch {
      /* ignore */
    }
  }, [])
  function updateThresholds(next: HeatmapThresholds) {
    setThresholds(next)
    try {
      localStorage.setItem('gradebook-heat-thresholds', JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

  // Visible columns, grouped by grade category (uncategorized last) so the
  // header can band them. Identity stays by id, so grouping reorders columns
  // safely for every consumer (header, body, paste anchor, keyboard nav).
  const visibleAssignments = useMemo(() => {
    const visible = assignments.filter((a) => !hidden.has(a.id))
    if (categories.length === 0) return visible
    const order = new Map(categories.map((c, i) => [c.id, i]))
    const UNCAT = Number.MAX_SAFE_INTEGER
    return visible
      .map((a, i) => ({ a, i }))
      .sort((x, y) => {
        const cx = x.a.categoryId != null ? order.get(x.a.categoryId) ?? UNCAT - 1 : UNCAT
        const cy = y.a.categoryId != null ? order.get(y.a.categoryId) ?? UNCAT - 1 : UNCAT
        return cx - cy || x.i - y.i
      })
      .map(({ a }) => a)
  }, [assignments, hidden, categories])

  const hasCategoryRow = useMemo(
    () => visibleAssignments.some((a) => a.categoryId),
    [visibleAssignments],
  )
  const groups = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c.name]))
    const out: Array<{ id: string; name: string; span: number }> = []
    for (const a of visibleAssignments) {
      const id = a.categoryId ?? '__none__'
      const name = a.categoryId ? byId.get(a.categoryId) ?? t('uncategorized') : t('uncategorized')
      const last = out[out.length - 1]
      if (last && last.id === id) last.span += 1
      else out.push({ id, name, span: 1 })
    }
    return out
  }, [visibleAssignments, categories, t])

  const orderedStudents = useMemo(() => {
    if (!sort) return students
    const arr = [...students]
    arr.sort((a, b) => {
      const ga = gradeMap.get(gradeKey(sort.assignmentId, a.id))?.score ?? -1
      const gb = gradeMap.get(gradeKey(sort.assignmentId, b.id))?.score ?? -1
      return sort.dir === 'desc' ? gb - ga : ga - gb
    })
    return arr
  }, [students, sort, gradeMap])

  const rowVirtualizer = useVirtualizer({
    count: orderedStudents.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_H,
    overscan: 12,
  })

  useHotkeys('shift+/', () => setHelpOpen((v) => !v), [])

  function markFailed(key: string, isFailed: boolean) {
    setFailed((prev) => {
      const next = new Set(prev)
      if (isFailed) next.add(key)
      else next.delete(key)
      return next
    })
  }

  // Brief green confirmation pulse on a saved cell (color-only → reduced-motion safe).
  function flashSaved(key: string) {
    setSaved((prev) => new Set(prev).add(key))
    setTimeout(() => {
      setSaved((prev) => {
        const next = new Set(prev)
        next.delete(key)
        return next
      })
    }, 900)
  }

  function focusGrid() {
    requestAnimationFrame(() => scrollRef.current?.focus())
  }

  /**
   * The single commit primitive, shared by the desktop grid and the mobile
   * cards. Always addressed by stable ids: an empty cell upserts (no reason); a
   * changed existing grade opens the reason modal → PATCH; unchanged is a no-op.
   */
  function commitCell(assignmentId: string, studentId: string, score: number | null) {
    const key = gradeKey(assignmentId, studentId)
    const existing = gradeMap.get(key)
    const kind = classifyEdit(existing?.score, score)
    if (kind === 'noop') return
    if (kind === 'reason' && existing) {
      setReason({ gradeId: existing.id, assignmentId, studentId, newScore: score })
      return
    }
    markFailed(key, false)
    upsert.mutate(
      { assignmentId, studentId, score },
      { onError: () => markFailed(key, true), onSuccess: () => flashSaved(key) },
    )
  }

  function startEdit(seed?: string) {
    if (!active) return
    const a = visibleAssignments.find((x) => x.id === active.assignmentId)
    const s = orderedStudents.find((x) => x.id === active.studentId)
    if (!a || !s) return
    const current = gradeMap.get(gradeKey(a.id, s.id))?.score
    setDraft(seed ?? (current === null || current === undefined ? '' : String(current)))
    setEditing(true)
  }

  function commit(rawValue: string, move: 'down' | 'right' | null) {
    if (!active) return
    // Resolve the cell from its ids against the *current* order, so a sort/hide
    // between selecting and committing can never redirect the write.
    const a = visibleAssignments.find((x) => x.id === active.assignmentId)
    const s = orderedStudents.find((x) => x.id === active.studentId)
    setEditing(false)
    if (!a || !s) return
    commitCell(a.id, s.id, parseScore(rawValue))
    if (move) moveActive(move === 'down' ? { r: 1, c: 0 } : { r: 0, c: 1 })
    focusGrid()
  }

  function moveActive(delta: { r: number; c: number }) {
    setActive((prev) => {
      // Translate the current selection back into indices against the live
      // order, step, then re-key by id. A selection whose row/column was hidden
      // (findIndex === -1) falls back to the first cell.
      const baseR = prev ? orderedStudents.findIndex((s) => s.id === prev.studentId) : -1
      const baseC = prev ? visibleAssignments.findIndex((a) => a.id === prev.assignmentId) : -1
      const r = Math.max(0, Math.min(orderedStudents.length - 1, Math.max(0, baseR) + delta.r))
      const c = Math.max(0, Math.min(visibleAssignments.length - 1, Math.max(0, baseC) + delta.c))
      const s = orderedStudents[r]
      const a = visibleAssignments[c]
      if (!s || !a) return prev
      rowVirtualizer.scrollToIndex(r)
      return { studentId: s.id, assignmentId: a.id }
    })
  }

  function onGridKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (editing) return
    if (!active) {
      const s0 = orderedStudents[0]
      const a0 = visibleAssignments[0]
      if (s0 && a0) setActive({ studentId: s0.id, assignmentId: a0.id })
      return
    }
    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault()
        moveActive({ r: -1, c: 0 })
        break
      case 'ArrowDown':
        e.preventDefault()
        moveActive({ r: 1, c: 0 })
        break
      case 'ArrowLeft':
        e.preventDefault()
        moveActive({ r: 0, c: -1 })
        break
      case 'ArrowRight':
      case 'Tab':
        e.preventDefault()
        moveActive({ r: 0, c: 1 })
        break
      case 'Enter':
      case 'F2':
        e.preventDefault()
        startEdit()
        break
      case 'Backspace':
      case 'Delete':
        e.preventDefault()
        commit('', null)
        break
      default:
        if (e.key.length === 1 && /[0-9.-]/.test(e.key)) startEdit(e.key)
    }
  }

  function onCellInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    e.stopPropagation()
    if (e.key === 'Enter') {
      e.preventDefault()
      skipBlurRef.current = true
      commit(draft, 'down')
    } else if (e.key === 'Tab') {
      e.preventDefault()
      skipBlurRef.current = true
      commit(draft, 'right')
    } else if (e.key === 'Escape') {
      e.preventDefault()
      skipBlurRef.current = true
      setEditing(false)
      focusGrid()
    }
  }

  function onCellInputBlur() {
    // Click-away commits; key-driven exits already handled it.
    if (skipBlurRef.current) {
      skipBlurRef.current = false
      return
    }
    commit(draft, null)
  }

  function onPaste(e: React.ClipboardEvent<HTMLDivElement>) {
    if (!active || editing) return
    const text = e.clipboardData.getData('text/plain')
    if (!text) return
    e.preventDefault()
    // Anchor the paste block at the active cell's *current* position, resolved
    // from its ids so a prior sort/hide doesn't offset the whole block.
    const baseR = orderedStudents.findIndex((s) => s.id === active.studentId)
    const baseC = visibleAssignments.findIndex((a) => a.id === active.assignmentId)
    if (baseR < 0 || baseC < 0) return
    const matrix = parsePasteGrid(text)
    const rows: Array<{ assignmentId: string; studentId: string; score: number }> = []
    matrix.forEach((line, dr) => {
      line.forEach((cell, dc) => {
        const a = visibleAssignments[baseC + dc]
        const s = orderedStudents[baseR + dr]
        if (!a || !s) return
        // Skip blank AND non-numeric cells — paste never writes a score from
        // garbage (header rows, "absent"/"N/A"), which would overwrite a grade.
        const parsed = parsePastedCell(cell)
        if (!parsed.write) return
        rows.push({ assignmentId: a.id, studentId: s.id, score: parsed.score })
      })
    })
    if (rows.length) bulk.mutate(rows)
  }

  function confirmReason(result: ReasonResult) {
    if (!reason) return
    const key = gradeKey(reason.assignmentId, reason.studentId)
    markFailed(key, false)
    updateGrade.mutate(
      {
        id: reason.gradeId,
        assignmentId: reason.assignmentId,
        studentId: reason.studentId,
        score: reason.newScore,
        feedback: result.note || undefined,
        reason: result.reason,
      },
      { onError: () => markFailed(key, true), onSuccess: () => flashSaved(key) },
    )
    setReason(null)
    focusGrid()
  }

  const gridWidth = STUDENT_COL + visibleAssignments.length * COL + TOTAL_COL

  if (gradebook.isLoading) return <div className="pt-4"><LoadingState /></div>
  if (gradebook.isError)
    return (
      <div className="pt-4">
        <ErrorState title={tc('loadFailed')} onRetry={() => gradebook.refetch()} />
      </div>
    )

  if (students.length === 0) {
    return (
      <div className="pt-4">
        <EmptyState
          title={t('noStudents')}
          action={
            <AppButton asChild variant="outline">
              <Link href={`/classrooms/${classroomId}/roster`}>{tabs('roster')}</Link>
            </AppButton>
          }
        />
      </div>
    )
  }

  return (
    <div className="space-y-3 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="hidden text-xs text-muted-foreground sm:inline">{t('shortcutsHint')}</span>
        <div className="flex flex-1 items-center justify-end gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <AppButton variant="outline" size="sm">
                <SlidersHorizontal className="mr-1.5 h-4 w-4" />
                {t('thresholds')}
              </AppButton>
            </PopoverTrigger>
            <PopoverContent className="w-56 space-y-3">
              <div className="space-y-1">
                <Label htmlFor="th-low" className="text-xs">{t('thresholdLow')}</Label>
                <Input
                  id="th-low"
                  type="number"
                  value={thresholds.low}
                  onChange={(e) => updateThresholds({ ...thresholds, low: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="th-mid" className="text-xs">{t('thresholdMid')}</Label>
                <Input
                  id="th-mid"
                  type="number"
                  value={thresholds.mid}
                  onChange={(e) => updateThresholds({ ...thresholds, mid: Number(e.target.value) })}
                />
              </div>
            </PopoverContent>
          </Popover>
          <AppButton
            variant="outline"
            size="sm"
            onClick={() => setHelpOpen(true)}
            aria-label={t('shortcuts')}
            className="hidden sm:inline-flex"
          >
            <Keyboard className="h-4 w-4" />
          </AppButton>
          <AppButton size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('addAssignment')}
          </AppButton>
        </div>
      </div>

      {visibleAssignments.length === 0 ? (
        <EmptyState
          title={t('noAssignments')}
          action={
            <AppButton onClick={() => setAddOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              {t('addAssignment')}
            </AppButton>
          }
        />
      ) : (
        <>
          {/* Desktop: dense calm matrix (Linear/Stripe) — hairline grid, sticky
              header + sticky student column, keyboard + paste editing. */}
          <div
            ref={scrollRef}
            tabIndex={0}
            onKeyDown={onGridKeyDown}
            onPaste={onPaste}
            className="hidden h-[62vh] overflow-auto rounded-lg border border-border outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:block"
          >
            {/* Header */}
            <div className="sticky top-0 z-20" style={{ width: gridWidth }}>
              {hasCategoryRow ? (
                <div className="flex border-b border-border bg-secondary" style={{ width: gridWidth, height: GROUP_H }}>
                  <div
                    className="sticky left-0 z-30 border-r border-border bg-secondary"
                    style={{ width: STUDENT_COL }}
                  />
                  {groups.map((g, i) => (
                    <div
                      key={`${g.id}-${i}`}
                      className="flex items-center border-l border-border px-2"
                      style={{ width: g.span * COL }}
                    >
                      <span className="truncate font-mono text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground">
                        {g.name}
                      </span>
                    </div>
                  ))}
                  <div className="border-l border-border" style={{ width: TOTAL_COL }} />
                </div>
              ) : null}

              <div className="flex border-b border-border bg-secondary" style={{ width: gridWidth }}>
                <div
                  className="sticky left-0 z-30 flex items-center border-r border-border bg-secondary px-3 py-2 text-xs font-medium"
                  style={{ width: STUDENT_COL }}
                >
                  {t('student')}
                </div>
                {visibleAssignments.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-col justify-center border-l border-border px-2 py-1.5"
                    style={{ width: COL }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-medium" title={a.title}>
                        {a.title}
                      </span>
                      <ColumnMenu
                        sorted={sort?.assignmentId === a.id ? sort.dir : undefined}
                        onSort={() =>
                          setSort((s) =>
                            s?.assignmentId === a.id && s.dir === 'desc'
                              ? { assignmentId: a.id, dir: 'asc' }
                              : { assignmentId: a.id, dir: 'desc' },
                          )
                        }
                        onHide={() => setHidden((h) => new Set(h).add(a.id))}
                        onAdd={() => setAddOpen(true)}
                      />
                    </div>
                    <span className="font-mono text-[0.6rem] text-muted-foreground">
                      {t('max', { max: a.maxScore })}
                    </span>
                  </div>
                ))}
                <div
                  className="flex items-center justify-center border-l border-border px-2 py-2 text-xs font-medium"
                  style={{ width: TOTAL_COL }}
                >
                  {t('total')}
                </div>
              </div>
            </div>

            {/* Body (virtualized rows) */}
            <div style={{ height: rowVirtualizer.getTotalSize(), width: gridWidth, position: 'relative' }}>
              {rowVirtualizer.getVirtualItems().map((vr) => {
                const student = orderedStudents[vr.index]
                if (!student) return null
                const total = weightedAverage(student.id, assignments, gradeMap, categories)
                return (
                  <div
                    key={student.id}
                    className="group absolute left-0 flex border-b border-border transition-colors hover:bg-secondary/40"
                    style={{ top: vr.start, height: ROW_H, width: gridWidth }}
                  >
                    <StudentCell
                      student={student}
                      classroomId={classroomId}
                      risk={riskByStudent.get(student.id)}
                    />
                    {visibleAssignments.map((a) => {
                      const g = gradeMap.get(gradeKey(a.id, student.id))
                      const key = gradeKey(a.id, student.id)
                      const isActive =
                        active?.studentId === student.id && active?.assignmentId === a.id
                      const isEditing = isActive && editing
                      return (
                        <div
                          key={a.id}
                          onMouseDown={() => setActive({ studentId: student.id, assignmentId: a.id })}
                          onDoubleClick={() => {
                            setActive({ studentId: student.id, assignmentId: a.id })
                            startEdit()
                          }}
                          className={cn(
                            'relative flex items-center justify-center border-l border-border text-sm tabular-nums transition-colors',
                            heatClass(g?.score, a.maxScore, thresholds),
                            saved.has(key) && 'ring-2 ring-inset ring-success/70',
                            isActive && 'ring-2 ring-inset ring-ring',
                            failed.has(key) && 'ring-2 ring-inset ring-destructive',
                          )}
                          style={{ width: COL }}
                        >
                          {isEditing ? (
                            <motion.input
                              autoFocus
                              initial={reduce ? false : { scale: 0.9 }}
                              animate={{ scale: 1 }}
                              transition={spring.snappy}
                              value={draft}
                              onChange={(e) => setDraft(e.target.value)}
                              onKeyDown={onCellInputKeyDown}
                              onBlur={onCellInputBlur}
                              className="h-full w-full bg-background px-2 text-center outline-none ring-2 ring-inset ring-ring"
                            />
                          ) : g?.score !== null && g?.score !== undefined ? (
                            g.score
                          ) : (
                            <span className="text-muted-foreground">·</span>
                          )}
                          {failed.has(key) ? (
                            <span className="absolute right-0.5 top-0 text-[9px] text-destructive">!</span>
                          ) : null}
                        </div>
                      )
                    })}
                    <div
                      className="flex items-center justify-center border-l border-border bg-secondary/50 text-sm font-medium tabular-nums"
                      style={{ width: TOTAL_COL }}
                    >
                      {total === null ? <span className="text-muted-foreground">—</span> : `${total}%`}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Mobile: per-student card drill-down (genuinely usable at 360px). */}
          <div className="md:hidden">
            <GradebookCards
              students={students}
              assignments={visibleAssignments}
              categories={categories}
              gradeMap={gradeMap}
              riskByStudent={riskByStudent}
              thresholds={thresholds}
              classroomId={classroomId}
              saved={saved}
              failed={failed}
              onCommit={commitCell}
            />
          </div>
        </>
      )}

      <AssignmentDialog classroomId={classroomId} open={addOpen} onOpenChange={setAddOpen} />
      <ReasonModal open={reason !== null} onOpenChange={(o) => !o && setReason(null)} onConfirm={confirmReason} />

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('shortcuts')}</DialogTitle>
          </DialogHeader>
          <ul className="space-y-1 text-sm">
            <ShortcutRow keys="↑ ↓ ← →" label={t('kbd.navigate')} />
            <ShortcutRow keys="Enter · F2" label={t('kbd.edit')} />
            <ShortcutRow keys="Enter · Tab" label={t('kbd.commit')} />
            <ShortcutRow keys="Esc" label={t('kbd.cancel')} />
            <ShortcutRow keys="Ctrl/⌘ + V" label={t('kbd.paste')} />
            <ShortcutRow keys="Backspace" label={t('kbd.delete')} />
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function StudentCell({
  student,
  classroomId,
  risk,
}: {
  student: Student
  classroomId: string
  risk: RiskScore | undefined
}) {
  return (
    <div
      className="sticky left-0 z-10 flex items-center justify-between gap-2 border-r border-border bg-card px-3 transition-colors group-hover:bg-secondary"
      style={{ width: STUDENT_COL }}
    >
      <Link
        href={`/students/${student.id}?classroomId=${classroomId}`}
        className="truncate text-sm hover:underline"
      >
        {student.fullName}
      </Link>
      <RiskScoreBadge score={risk} size="sm" />
    </div>
  )
}

function ColumnMenu({
  sorted,
  onSort,
  onHide,
  onAdd,
}: {
  sorted?: 'asc' | 'desc' | undefined
  onSort: () => void
  onHide: () => void
  onAdd: () => void
}) {
  const t = useTranslations('classroom.gradebook')
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'rounded p-0.5 text-muted-foreground outline-none transition-colors hover:bg-accent-50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
          sorted && 'text-accent',
        )}
      >
        <ChevronDown className={cn('h-3.5 w-3.5', sorted === 'asc' && 'rotate-180')} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onSort}>{t('sortByScore')}</DropdownMenuItem>
        <DropdownMenuItem onSelect={onHide}>{t('hide')}</DropdownMenuItem>
        <DropdownMenuItem onSelect={onAdd}>{t('addAssignment')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ShortcutRow({ keys, label }: { keys: string; label: string }) {
  return (
    <li className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">{keys}</kbd>
    </li>
  )
}
