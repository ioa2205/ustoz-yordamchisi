'use client'

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useHotkeys } from 'react-hotkeys-hook'
import { ArrowDown, ArrowUp, Check, ChevronDown, EyeOff, Keyboard, Plus, SlidersHorizontal, Users } from 'lucide-react'
import type { RiskLevel, Student } from '@app/types'
import {
  Button,
  Empty,
  Field,
  Initials,
  Input,
  LinkButton,
  LoadingRows,
  Menu,
  MenuItem,
  Problem,
  StatStrip,
  UaDialog,
  UaPopover,
} from '@/components/ua'
import { isFlagged, latestPerStudent, riskDigestQuery } from '@/features/classrooms/class-pulse'
import { AssignmentDialog } from '@/features/assignments/AssignmentDialog'
import {
  flattenGradebook,
  useBulkGrades,
  useGradebook,
  useGradeCategories,
  useUpdateGrade,
  useUpsertGrade,
} from './hooks'
import { GradebookCards } from './GradebookCards'
import { parsePasteGrid, parsePastedCell, parseScore } from './gradebook-paste'
import {
  buildGradeMap,
  classifyEdit,
  DEFAULT_THRESHOLDS,
  gradeKey,
  heatTone,
  weightedAverage,
  type HeatmapThresholds,
} from './gradebook-compute'
import { ReasonModal, type ReasonResult } from './ReasonModal'
import { routes } from '@/lib/routes'

const STUDENT_COL = 252
const COL = 112
const TOTAL_COL = 100
const ROW_H = 52
const GROUP_H = 30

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

/**
 * A class's grades (concept 24): a few headline numbers, then the table —
 * pupils down, assignments across, each score softly tinted by how it went.
 * Keyboard-first on a desk (arrows, type to edit, Enter, paste a block from a
 * spreadsheet); a card per pupil on a phone.
 */
export function GradebookGrid({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.gradebook')
  const tabs = useTranslations('classroom.tabs')
  const levels = useTranslations('classroom.risk.level')
  const common = useTranslations('common')
  const gradebook = useGradebook(classroomId)
  const categoriesQuery = useGradeCategories(classroomId)
  const risk = useQuery(riskDigestQuery(classroomId))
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
  const latestRisk = useMemo(() => latestPerStudent(risk.data?.items ?? []), [risk.data])
  const flaggedLevel = useMemo(() => {
    const map = new Map<string, RiskLevel>()
    for (const score of latestRisk) if (isFlagged(score)) map.set(score.studentId, score.level ?? score.riskLevel)
    return map
  }, [latestRisk])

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

  const hasCategoryRow = useMemo(() => visibleAssignments.some((a) => a.categoryId), [visibleAssignments])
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

  const totals = useMemo(() => {
    const map = new Map<string, number | null>()
    for (const student of students) map.set(student.id, weightedAverage(student.id, assignments, gradeMap, categories))
    return map
  }, [students, assignments, gradeMap, categories])
  const classAverage = useMemo(() => {
    const values = [...totals.values()].filter((value): value is number => value !== null)
    return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null
  }, [totals])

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

  // Brief green confirmation on a saved cell (colour only, so motion-safe).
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

  if (gradebook.isLoading) {
    return (
      <section className="ua-card">
        <LoadingRows rows={6} label={common('loading')} />
      </section>
    )
  }
  if (gradebook.isError) {
    return (
      <section className="ua-card">
        <Problem title={t('errorTitle')} retryLabel={common('retry')} onRetry={() => void gradebook.refetch()} />
      </section>
    )
  }

  if (students.length === 0) {
    return (
      <section className="ua-card ua-in">
        <Empty
          icon={<Users size={22} />}
          title={t('noStudentsTitle')}
          body={t('noStudents')}
          action={<LinkButton href={routes.classStudents(classroomId)}>{tabs('roster')}</LinkButton>}
        />
      </section>
    )
  }

  return (
    <>
      <StatStrip
        items={[
          {
            key: 'avg',
            label: t('statAverage'),
            value: classAverage ?? '—',
            unit: classAverage !== null ? '%' : undefined,
          },
          { key: 'assignments', label: t('statAssignments'), value: assignments.length },
          {
            key: 'attention',
            label: t('statAttention'),
            value: flaggedLevel.size,
            tone: flaggedLevel.size > 0 ? 'danger' : undefined,
          },
        ]}
      />

      <div className="ua-toolbar ua-in">
        {hidden.size > 0 ? (
          <Button size="sm" icon={<EyeOff size={16} aria-hidden="true" />} onClick={() => setHidden(new Set())}>
            {t('hiddenColumns', { count: hidden.size })} · {t('showAll')}
          </Button>
        ) : (
          <span className="ua-hint ua-gb-hint">
            <Check size={15} aria-hidden="true" />
            {t('autosave')}
          </span>
        )}
        <div className="ua-toolbar-end">
          <UaPopover
            align="end"
            label={t('thresholds')}
            trigger={
              <Button size="sm" icon={<SlidersHorizontal size={16} aria-hidden="true" />}>
                {t('thresholds')}
              </Button>
            }
          >
            <div className="ua-form-grid">
              <Field label={t('thresholdLow')}>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={thresholds.low}
                  onChange={(e) => updateThresholds({ ...thresholds, low: Number(e.target.value) })}
                />
              </Field>
              <Field label={t('thresholdMid')}>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={thresholds.mid}
                  onChange={(e) => updateThresholds({ ...thresholds, mid: Number(e.target.value) })}
                />
              </Field>
            </div>
          </UaPopover>
          <Button
            size="sm"
            iconOnly
            className="ua-desk-only"
            aria-label={t('shortcuts')}
            onClick={() => setHelpOpen(true)}
          >
            <Keyboard size={17} aria-hidden="true" />
          </Button>
          <Button size="sm" icon={<Plus size={17} aria-hidden="true" />} onClick={() => setAddOpen(true)}>
            {t('addAssignment')}
          </Button>
        </div>
      </div>

      {visibleAssignments.length === 0 ? (
        <section className="ua-card ua-in">
          <Empty
            title={t('noAssignmentsTitle')}
            body={t('noAssignments')}
            action={
              <Button tone="primary" icon={<Plus size={18} aria-hidden="true" />} onClick={() => setAddOpen(true)}>
                {t('addAssignment')}
              </Button>
            }
          />
        </section>
      ) : (
        <>
          {/* Desk: the table. Sticky header and pupil column, zebra rows,
              keyboard and paste editing on the focused grid. */}
          <section className="ua-card ua-gb ua-in ua-desk-only" style={{ ['--i' as string]: 1 }}>
            <div
              ref={scrollRef}
              tabIndex={0}
              role="grid"
              aria-label={t('gridLabel')}
              aria-rowcount={orderedStudents.length + 1}
              onKeyDown={onGridKeyDown}
              onPaste={onPaste}
              className="ua-gb-scroll"
            >
              <div className="ua-gb-head" style={{ width: gridWidth }}>
                {hasCategoryRow ? (
                  <div className="ua-gb-groups" style={{ height: GROUP_H }}>
                    <div className="ua-gb-corner" style={{ width: STUDENT_COL }} />
                    {groups.map((group, index) => (
                      <div key={`${group.id}-${index}`} className="ua-gb-group" style={{ width: group.span * COL }}>
                        <span>{group.name}</span>
                      </div>
                    ))}
                    <div style={{ width: TOTAL_COL }} />
                  </div>
                ) : null}

                <div className="ua-gb-cols" role="row">
                  <div className="ua-gb-corner ua-gb-colhead" role="columnheader" style={{ width: STUDENT_COL }}>
                    {t('student')}
                  </div>
                  {visibleAssignments.map((a) => {
                    const sorted = sort?.assignmentId === a.id ? sort.dir : undefined
                    return (
                      <div key={a.id} className="ua-gb-colhead" role="columnheader" style={{ width: COL }}>
                        <span className="ua-gb-coltitle" title={a.title}>
                          {a.title}
                        </span>
                        <span className="ua-gb-colmeta">
                          {t('max', { max: a.maxScore })}
                          <ColumnMenu
                            title={a.title}
                            sorted={sorted}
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
                        </span>
                      </div>
                    )
                  })}
                  <div className="ua-gb-colhead ua-gb-totalhead" role="columnheader" style={{ width: TOTAL_COL }}>
                    {t('total')}
                  </div>
                </div>
              </div>

              <div className="ua-gb-body" style={{ height: rowVirtualizer.getTotalSize(), width: gridWidth }}>
                {rowVirtualizer.getVirtualItems().map((vr) => {
                  const student = orderedStudents[vr.index]
                  if (!student) return null
                  const total = totals.get(student.id) ?? null
                  return (
                    <div
                      key={student.id}
                      role="row"
                      className="ua-gb-row"
                      data-odd={vr.index % 2 === 1 ? '' : undefined}
                      style={{ top: vr.start, height: ROW_H, width: gridWidth }}
                    >
                      <StudentCell
                        student={student}
                        classroomId={classroomId}
                        flagged={flaggedLevel.get(student.id)}
                        flaggedLabel={(level) => t('atRisk', { level: levels(level) })}
                      />
                      {visibleAssignments.map((a) => {
                        const g = gradeMap.get(gradeKey(a.id, student.id))
                        const key = gradeKey(a.id, student.id)
                        const isActive = active?.studentId === student.id && active?.assignmentId === a.id
                        const isEditing = isActive && editing
                        return (
                          <div
                            key={a.id}
                            role="gridcell"
                            aria-label={t('cellAria', { student: student.fullName, assignment: a.title })}
                            onMouseDown={() => setActive({ studentId: student.id, assignmentId: a.id })}
                            onDoubleClick={() => {
                              setActive({ studentId: student.id, assignmentId: a.id })
                              startEdit()
                            }}
                            className="ua-gb-cell"
                            data-heat={heatTone(g?.score, a.maxScore, thresholds)}
                            data-active={isActive ? '' : undefined}
                            data-saved={saved.has(key) ? '' : undefined}
                            data-failed={failed.has(key) ? '' : undefined}
                            style={{ width: COL }}
                          >
                            {isEditing ? (
                              <input
                                autoFocus
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                onKeyDown={onCellInputKeyDown}
                                onBlur={onCellInputBlur}
                                inputMode="decimal"
                                className="ua-gb-input"
                              />
                            ) : g?.score !== null && g?.score !== undefined ? (
                              <span>{g.score}</span>
                            ) : (
                              <span className="ua-gb-empty">·</span>
                            )}
                          </div>
                        )
                      })}
                      <div className="ua-gb-total" role="gridcell" style={{ width: TOTAL_COL }}>
                        {total === null ? <span className="ua-gb-empty">—</span> : `${total}%`}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </section>

          {/* Phone: a card per pupil that opens into their assignments. */}
          <div className="ua-phone-only">
            <GradebookCards
              students={students}
              assignments={visibleAssignments}
              categories={categories}
              gradeMap={gradeMap}
              flagged={flaggedLevel}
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

      <UaDialog open={helpOpen} onOpenChange={setHelpOpen} title={t('shortcuts')} closeLabel={common('close')} size="sm">
        <ul className="ua-plain-list ua-keys">
          <ShortcutRow keys={['↑', '↓', '←', '→']} label={t('kbd.navigate')} />
          <ShortcutRow keys={['Enter', 'F2']} label={t('kbd.edit')} />
          <ShortcutRow keys={['Enter', 'Tab']} label={t('kbd.commit')} />
          <ShortcutRow keys={['Esc']} label={t('kbd.cancel')} />
          <ShortcutRow keys={['Ctrl/⌘', 'V']} label={t('kbd.paste')} />
          <ShortcutRow keys={['Backspace']} label={t('kbd.delete')} />
        </ul>
      </UaDialog>
    </>
  )
}

function StudentCell({
  student,
  classroomId,
  flagged,
  flaggedLabel,
}: {
  student: Student
  classroomId: string
  flagged: RiskLevel | undefined
  flaggedLabel: (level: RiskLevel) => string
}) {
  return (
    <div className="ua-gb-student" role="rowheader" style={{ width: STUDENT_COL }}>
      <Initials name={student.fullName} size="sm" tone={flagged ? 'danger' : 'accent'} />
      <Link href={routes.student(student.id, { classroomId })} tabIndex={-1}>
        {student.fullName}
      </Link>
      {flagged ? (
        <span className="ua-gb-flag" title={flaggedLabel(flagged)}>
          <span className="sr-only">{flaggedLabel(flagged)}</span>
        </span>
      ) : null}
    </div>
  )
}

function ColumnMenu({
  title,
  sorted,
  onSort,
  onHide,
  onAdd,
}: {
  title: string
  sorted?: 'asc' | 'desc' | undefined
  onSort: () => void
  onHide: () => void
  onAdd: () => void
}) {
  const t = useTranslations('classroom.gradebook')
  return (
    <Menu
      trigger={
        <button
          type="button"
          className="ua-gb-colbtn"
          data-on={sorted ? '' : undefined}
          aria-label={t('columnMenu', { title })}
          tabIndex={-1}
        >
          {sorted === 'asc' ? (
            <ArrowUp size={14} aria-hidden="true" />
          ) : sorted === 'desc' ? (
            <ArrowDown size={14} aria-hidden="true" />
          ) : (
            <ChevronDown size={14} aria-hidden="true" />
          )}
        </button>
      }
    >
      <MenuItem icon={<ArrowDown size={17} aria-hidden="true" />} onSelect={onSort}>
        {t('sortByScore')}
      </MenuItem>
      <MenuItem icon={<EyeOff size={17} aria-hidden="true" />} onSelect={onHide}>
        {t('hide')}
      </MenuItem>
      <MenuItem icon={<Plus size={17} aria-hidden="true" />} onSelect={onAdd}>
        {t('addAssignment')}
      </MenuItem>
    </Menu>
  )
}

function ShortcutRow({ keys, label }: { keys: string[]; label: string }) {
  return (
    <li>
      <span>{label}</span>
      <span className="ua-keys-set">
        {keys.map((key) => (
          <kbd key={key} className="ua-kbd">
            {key}
          </kbd>
        ))}
      </span>
    </li>
  )
}
