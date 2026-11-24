'use client'

import { useLocale, useTranslations } from 'next-intl'
import { ArrowDown, ArrowUp, ChevronDown, EyeOff, Plus } from 'lucide-react'
import type { Assignment } from '@app/types'
import { Menu, MenuItem } from '@/components/desk'
import { formatDayMonth } from '@/lib/dates'
import type { ColumnAverage } from '../journal-keys'

export function ColumnHead({
  assignment,
  width,
  average,
  sorted,
  onSort,
  onHide,
  onAddColumn,
}: {
  assignment: Assignment
  width: number
  average: ColumnAverage | null
  sorted: 'asc' | 'desc' | undefined
  onSort: () => void
  onHide: () => void
  onAddColumn: () => void
}) {
  const t = useTranslations('app')
  const locale = useLocale()

  const dueDate = assignment.dueAt ? new Date(assignment.dueAt) : null
  const dueLabel =
    dueDate && Number.isFinite(dueDate.getTime()) ? formatDayMonth(dueDate, locale) : null

  return (
    <div className="yd-j-colhead" role="columnheader" style={{ width }}>
      <div className="yd-j-colhead-top">
        <span className="yd-j-coltitle" title={assignment.title}>
          {assignment.title}
        </span>

        <Menu
          trigger={
            <button
              type="button"
              className="yd-j-colbtn"
              data-on={sorted ? '' : undefined}
              aria-label={assignment.title}
              tabIndex={-1}
            >
              {sorted === 'asc' ? (
                <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
              ) : sorted === 'desc' ? (
                <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          }
        >
          <MenuItem icon={<ArrowDown size={16} strokeWidth={1.75} aria-hidden="true" />} onSelect={onSort}>
            {t('journal.marks.sortByScore')}
          </MenuItem>
          <MenuItem icon={<EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />} onSelect={onHide}>
            {t('journal.marks.hideColumn')}
          </MenuItem>
          <MenuItem icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />} onSelect={onAddColumn}>
            {t('journal.marks.addColumn')}
          </MenuItem>
        </Menu>
      </div>

      <div className="yd-j-colmeta">
        {dueLabel ? <span>{dueLabel}</span> : null}
        <div className="yd-j-colmeta-row">
          <span>{t('journal.marks.max', { max: assignment.maxScore })}</span>
          <span className="yd-j-colavg">
            {average
              ? t('journal.marks.colAvg', { pct: average.avgPct })
              : t('journal.marks.colAvgEmpty')}
          </span>
        </div>
      </div>
    </div>
  )
}
