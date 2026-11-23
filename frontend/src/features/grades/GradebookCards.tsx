'use client'

import { Fragment, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ChevronDown } from 'lucide-react'
import type { Assignment, GradeCategory, Grade, RiskLevel, Student } from '@app/types'
import { Initials } from '@/components/ua'
import { parseScore } from './gradebook-paste'
import { gradeKey, heatTone, weightedAverage, type HeatmapThresholds } from './gradebook-compute'
import { routes } from '@/lib/routes'

/**
 * The gradebook on a phone: a card per pupil that opens into their
 * assignments (grouped by category), each with a large number field.
 *
 * Edits route through the grid's own `commitCell` (addressed by stable ids),
 * so the reason step and the sort-safe identity rules are shared, never
 * duplicated.
 */
export function GradebookCards({
  students,
  assignments,
  categories,
  gradeMap,
  flagged,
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
  flagged: Map<string, RiskLevel>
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
    <ul className="ua-gbc">
      {students.map((s) => {
        const total = weightedAverage(s.id, assignments, gradeMap, categories)
        const isOpen = expanded.has(s.id)
        return (
          <li key={s.id} className="ua-gbc-card">
            <button type="button" className="ua-gbc-head" onClick={() => toggle(s.id)} aria-expanded={isOpen}>
              <Initials name={s.fullName} tone={flagged.has(s.id) ? 'danger' : 'accent'} />
              <span className="ua-gbc-name">
                <b>{s.fullName}</b>
                <small>{total === null ? t('noTotal') : t('totalValue', { value: total })}</small>
              </span>
              <ChevronDown size={18} className="ua-gbc-chev" data-open={isOpen ? '' : undefined} aria-hidden="true" />
            </button>

            {isOpen ? (
              <div className="ua-gbc-body">
                {assignments.length === 0 ? (
                  <p className="ua-hint">{t('noAssignments')}</p>
                ) : (
                  assignments.map((a, i) => {
                    const prev = assignments[i - 1]
                    const showCat = categories.length > 0 && (i === 0 || (prev && prev.categoryId !== a.categoryId))
                    const label = a.categoryId ? catName.get(a.categoryId) ?? t('uncategorized') : t('uncategorized')
                    return (
                      <Fragment key={a.id}>
                        {showCat ? <p className="ua-subhead">{label}</p> : null}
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
                <Link href={routes.student(s.id, { classroomId })} className="ua-card-link ua-gap-top-sm">
                  {t('openStudent')}
                </Link>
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
    <div className="ua-gbc-row">
      <div className="ua-gbc-what">
        <span>{assignment.title}</span>
        <small>{t('max', { max: assignment.maxScore })}</small>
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
        className="ua-gbc-input"
        data-heat={heatTone(current, assignment.maxScore, thresholds)}
        data-saved={saved ? '' : undefined}
        data-failed={failed ? '' : undefined}
      />
    </div>
  )
}
