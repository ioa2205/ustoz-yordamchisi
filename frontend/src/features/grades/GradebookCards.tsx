'use client'

import { Fragment, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ChevronDown } from 'lucide-react'
import type { Assignment, GradeCategory, Grade, RiskScore, Student } from '@app/types'
import { cn } from '@app/ui'
import { RiskScoreBadge } from '@/features/_shared/RiskScoreBadge'
import { parseScore } from './gradebook-paste'
import { gradeKey, heatClass, weightedAverage, type HeatmapThresholds } from './gradebook-compute'

/**
 * Mobile gradebook (plan.md §2.7 / Phase 6): a per-student card drill-down so
 * the dense desktop matrix stays genuinely usable at 360px. Each card expands to
 * an accordion of that student's assignments — grouped by category — with a large
 * tap-friendly number input per cell.
 *
 * Edits route through the exact same `commitCell` as the desktop grid (resolved
 * by stable {assignmentId, studentId} ids), so the reason-modal flow and the
 * sort↔row-identity guarantees are shared, never duplicated.
 */
export function GradebookCards({
  students,
  assignments,
  categories,
  gradeMap,
  riskByStudent,
  thresholds,
  classroomId,
  saved,
  failed,
  onCommit,
}: {
  students: Student[]
  /** Already filtered + category-grouped, same array the desktop grid renders. */
  assignments: Assignment[]
  categories: GradeCategory[]
  gradeMap: Map<string, Grade>
  riskByStudent: Map<string, RiskScore>
  thresholds: HeatmapThresholds
  classroomId: string
  saved: Set<string>
  failed: Set<string>
  onCommit: (assignmentId: string, studentId: string, score: number | null) => void
}) {
  const t = useTranslations('classroom.gradebook')
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const catName = new Map(categories.map((c) => [c.id, c.name]))

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <ul className="space-y-2">
      {students.map((s) => {
        const total = weightedAverage(s.id, assignments, gradeMap, categories)
        const isOpen = expanded.has(s.id)
        return (
          <li key={s.id} className="overflow-hidden rounded-lg border border-border bg-card">
            <button
              type="button"
              onClick={() => toggle(s.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center gap-3 px-3 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold uppercase text-muted-foreground">
                {initials(s.fullName)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{s.fullName}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {total === null ? t('noTotal') : t('totalValue', { value: total })}
                </span>
              </span>
              <RiskScoreBadge score={riskByStudent.get(s.id)} size="sm" />
              <ChevronDown
                className={cn(
                  'size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none',
                  isOpen && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </button>

            {isOpen ? (
              <div className="border-t border-border px-3 py-2">
                {assignments.length === 0 ? (
                  <p className="py-3 text-sm text-muted-foreground">{t('noAssignments')}</p>
                ) : (
                  assignments.map((a, i) => {
                    const prev = assignments[i - 1]
                    const showCat =
                      i === 0 || (prev && prev.categoryId !== a.categoryId)
                    const label = a.categoryId
                      ? catName.get(a.categoryId) ?? t('uncategorized')
                      : t('uncategorized')
                    return (
                      <Fragment key={a.id}>
                        {showCat ? (
                          <p className="mt-2 mb-0.5 font-mono text-[0.65rem] uppercase tracking-[0.16em] text-muted-foreground first:mt-0">
                            {label}
                          </p>
                        ) : null}
                        <GradeCardRow
                          assignment={a}
                          student={s}
                          grade={gradeMap.get(gradeKey(a.id, s.id))}
                          thresholds={thresholds}
                          saved={saved.has(gradeKey(a.id, s.id))}
                          failed={failed.has(gradeKey(a.id, s.id))}
                          onCommit={onCommit}
                        />
                      </Fragment>
                    )
                  })
                )}
                <div className="mt-2 border-t border-border pt-2">
                  <Link
                    href={`/students/${s.id}?classroomId=${classroomId}`}
                    className="text-xs font-medium text-accent underline-offset-4 hover:underline"
                  >
                    {t('openStudent')}
                  </Link>
                </div>
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

function GradeCardRow({
  assignment,
  student,
  grade,
  thresholds,
  saved,
  failed,
  onCommit,
}: {
  assignment: Assignment
  student: Student
  grade: Grade | undefined
  thresholds: HeatmapThresholds
  saved: boolean
  failed: boolean
  onCommit: (assignmentId: string, studentId: string, score: number | null) => void
}) {
  const t = useTranslations('classroom.gradebook')
  const current = grade?.score
  const currentText = current === null || current === undefined ? '' : String(current)

  function commit(raw: string) {
    const next = parseScore(raw)
    if ((next ?? null) === (current ?? null)) return
    onCommit(assignment.id, student.id, next)
  }
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      e.currentTarget.blur()
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <p className="truncate text-sm">{assignment.title}</p>
        <p className="text-[0.7rem] text-muted-foreground">{t('max', { max: assignment.maxScore })}</p>
      </div>
      <input
        type="text"
        inputMode="decimal"
        defaultValue={currentText}
        key={currentText}
        onKeyDown={onKeyDown}
        onBlur={(e) => commit(e.target.value)}
        aria-label={t('cellAria', { student: student.fullName, assignment: assignment.title })}
        placeholder="·"
        className={cn(
          'h-10 w-20 shrink-0 rounded-md border text-center text-sm tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
          heatClass(current, assignment.maxScore, thresholds) || 'bg-background',
          saved ? 'border-success ring-1 ring-success' : failed ? 'border-destructive ring-1 ring-destructive' : 'border-border',
        )}
      />
    </div>
  )
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
}
