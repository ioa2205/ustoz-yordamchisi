'use client'

import { useMemo, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import type { Assignment, Grade, GradeCategory, RiskLevel, Student } from '@app/types'
import { Avatar, Card, Chip, Field, Select } from '@/components/desk'
import {
  gradeKey,
  heatTone,
  weightedAverage,
  type HeatmapThresholds,
} from '@/features/grades/gradebook-compute'
import { formatDayMonth } from '@/lib/dates'
import { routes } from '@/lib/routes'
import { columnAverage, parseScore } from '../journal-keys'

export function MarksPhone({
  classroomId,
  students,
  assignments,
  categories,
  gradeMap,
  flagged,
  thresholds,
  saved,
  failed,
  onCommitCell,
  onInvalidScore,
}: {
  classroomId: string
  students: Student[]
  assignments: Assignment[]
  categories: GradeCategory[]
  gradeMap: Map<string, Grade>
  flagged: Map<string, RiskLevel>
  thresholds: HeatmapThresholds
  saved: Set<string>
  failed: Set<string>
  onCommitCell: (assignmentId: string, studentId: string, score: number | null) => void
  onInvalidScore: (maxScore: number) => void
}) {
  const t = useTranslations('app')
  const locale = useLocale()
  const [selectedId, setSelectedId] = useState<string>(() => assignments[0]?.id ?? '')

  const activeAssignment = useMemo(
    () => assignments.find((a) => a.id === selectedId) ?? assignments[0] ?? null,
    [assignments, selectedId],
  )

  const colAvg = useMemo(
    () =>
      activeAssignment
        ? columnAverage(activeAssignment.id, activeAssignment.maxScore, students, gradeMap)
        : null,
    [activeAssignment, students, gradeMap],
  )

  if (!activeAssignment) return null

  const dueDate = activeAssignment.dueAt ? new Date(activeAssignment.dueAt) : null
  const dueLabel =
    dueDate && Number.isFinite(dueDate.getTime()) ? formatDayMonth(dueDate, locale) : null

  return (
    <div className="yd-j-phone-wrap">
      <Card className="yd-j-phone-picker">
        <Field label={t('journal.marks.pickAssignment')}>
          <Select
            value={activeAssignment.id}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </Select>
        </Field>

        <div className="yd-j-phone-meta">
          <Chip>{t('journal.marks.max', { max: activeAssignment.maxScore })}</Chip>
          <Chip>
            {colAvg
              ? t('journal.marks.colAvg', { pct: colAvg.avgPct })
              : t('journal.marks.colAvgEmpty')}
          </Chip>
          {dueLabel ? <span>{t('journal.marks.dueShort', { date: dueLabel })}</span> : null}
        </div>
      </Card>

      <Card className="yd-j-att-card">
        <ul className="yd-j-phone-list">
          {students.map((student) => {
            const key = gradeKey(activeAssignment.id, student.id)
            const grade = gradeMap.get(key)
            const total = weightedAverage(student.id, assignments, gradeMap, categories)
            const riskLevel = flagged.get(student.id)
            const riskLabel = riskLevel
              ? t('journal.marks.atRisk', { level: t(`students.risk.${riskLevel}`) })
              : null

            return (
              <PhoneStudentRow
                key={`${activeAssignment.id}:${student.id}`}
                classroomId={classroomId}
                student={student}
                assignment={activeAssignment}
                score={grade?.score}
                total={total}
                riskLabel={riskLabel}
                thresholds={thresholds}
                isSaved={saved.has(key)}
                isFailed={failed.has(key)}
                onCommit={(nextScore) => onCommitCell(activeAssignment.id, student.id, nextScore)}
                onInvalid={() => onInvalidScore(activeAssignment.maxScore)}
              />
            )
          })}
        </ul>
      </Card>
    </div>
  )
}

function PhoneStudentRow({
  classroomId,
  student,
  assignment,
  score,
  total,
  riskLabel,
  thresholds,
  isSaved,
  isFailed,
  onCommit,
  onInvalid,
}: {
  classroomId: string
  student: Student
  assignment: Assignment
  score: number | null | undefined
  total: number | null
  riskLabel: string | null
  thresholds: HeatmapThresholds
  isSaved: boolean
  isFailed: boolean
  onCommit: (next: number | null) => void
  onInvalid: () => void
}) {
  const t = useTranslations('app')
  const currentText = score === null || score === undefined ? '' : String(score)

  function handleCommit(raw: string, input: HTMLInputElement) {
    const parsed = parseScore(raw, assignment.maxScore)
    if (parsed === 'invalid') {
      onInvalid()
      input.value = currentText
      return
    }
    if ((parsed ?? null) === (score ?? null)) return
    onCommit(parsed)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.blur()
    }
  }

  return (
    <li className="yd-j-phone-row">
      <div className="yd-j-phone-student">
        <Avatar name={student.fullName} size="sm" />
        <div className="yd-j-phone-ident">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <Link
              href={routes.student(student.id, { classroomId })}
              className="yd-j-student-link"
            >
              {student.fullName}
            </Link>
            {riskLabel ? (
              <span className="yd-j-risk-dot" title={riskLabel}>
                <span className="yd-sr">{riskLabel}</span>
              </span>
            ) : null}
          </div>
          <span className="yd-j-phone-sub">
            {total === null
              ? t('journal.marks.noTotal')
              : t('journal.marks.totalValue', { value: total })}
          </span>
        </div>
      </div>

      <div className="yd-j-phone-input-wrap">
        <input
          key={`${assignment.id}:${student.id}:${currentText}`}
          type="text"
          inputMode="decimal"
          defaultValue={currentText}
          placeholder="·"
          aria-label={t('journal.marks.cellAria', {
            student: student.fullName,
            assignment: assignment.title,
          })}
          className="yd-j-phone-input"
          data-heat={heatTone(score, assignment.maxScore, thresholds)}
          onKeyDown={onKeyDown}
          onBlur={(e) => handleCommit(e.target.value, e.currentTarget)}
        />
        {isSaved || isFailed ? (
          <span
            className="yd-j-phone-dot"
            data-state={isFailed ? 'failed' : 'saved'}
            aria-hidden="true"
          />
        ) : null}
      </div>
    </li>
  )
}
