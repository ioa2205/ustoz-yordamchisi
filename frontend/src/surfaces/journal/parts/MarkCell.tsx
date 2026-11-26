'use client'

import type { KeyboardEvent } from 'react'
import { useTranslations } from 'next-intl'
import type { HeatTone } from '@/features/grades/gradebook-compute'

export function MarkCell({
  id,
  studentName,
  assignmentTitle,
  score,
  maxScore,
  heat,
  width,
  isActive,
  isEditing,
  isSaved,
  isFailed,
  draft,
  onDraftChange,
  onInputKeyDown,
  onInputBlur,
  onMouseDown,
  onDoubleClick,
}: {
  id: string
  studentName: string
  assignmentTitle: string
  score: number | null | undefined
  maxScore: number
  heat: HeatTone | undefined
  width: number
  isActive: boolean
  isEditing: boolean
  isSaved: boolean
  isFailed: boolean
  draft: string
  onDraftChange: (value: string) => void
  onInputKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  onInputBlur: () => void
  onMouseDown: () => void
  onDoubleClick: () => void
}) {
  const t = useTranslations('app')
  const label = t('journal.marks.cellAria', { student: studentName, assignment: assignmentTitle })
  const scoreLabel = score === null || score === undefined
    ? t('journal.marks.noScoreAria')
    : t('journal.marks.scoreAria', { score, max: maxScore })

  return (
    <div
      id={id}
      role="gridcell"
      aria-label={`${label}, ${scoreLabel}`}
      onMouseDown={onMouseDown}
      onDoubleClick={onDoubleClick}
      className="yd-j-cell"
      data-heat={heat}
      data-active={isActive ? '' : undefined}
      data-saved={isSaved ? '' : undefined}
      data-failed={isFailed ? '' : undefined}
      style={{ width }}
    >
      {isEditing ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={onInputKeyDown}
          onBlur={onInputBlur}
          inputMode="decimal"
          aria-label={label}
          className="yd-j-cell-input"
        />
      ) : (
        <span className="yd-j-cell-pill">
          {score !== null && score !== undefined ? (
            score
          ) : (
            <span className="yd-j-cell-empty">·</span>
          )}
        </span>
      )}
    </div>
  )
}
