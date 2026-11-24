'use client'

import type { KeyboardEvent } from 'react'
import { useTranslations } from 'next-intl'
import type { HeatTone } from '@/features/grades/gradebook-compute'

export function MarkCell({
  studentName,
  assignmentTitle,
  score,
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
  studentName: string
  assignmentTitle: string
  score: number | null | undefined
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

  return (
    <div
      role="gridcell"
      aria-label={t('journal.marks.cellAria', { student: studentName, assignment: assignmentTitle })}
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
          aria-label={t('journal.marks.cellAria', { student: studentName, assignment: assignmentTitle })}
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
