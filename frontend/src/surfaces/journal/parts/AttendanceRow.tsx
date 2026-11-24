'use client'

import { useRef, type KeyboardEvent } from 'react'
import { useTranslations } from 'next-intl'
import { Check, CloudOff, Loader2 } from 'lucide-react'
import type { AttendanceRosterEntry, AttendanceStatus } from '@app/types'
import { Avatar, type SaveStatus } from '@/components/desk'

export const ATTENDANCE_STATUS_OPTIONS: ReadonlyArray<{
  value: AttendanceStatus
  key: 'present' | 'late' | 'absent' | 'excused'
  hotkey: string
}> = [
  { value: 'PRESENT', key: 'present', hotkey: '1' },
  { value: 'LATE', key: 'late', hotkey: '2' },
  { value: 'ABSENT', key: 'absent', hotkey: '3' },
  { value: 'EXCUSED', key: 'excused', hotkey: '4' },
]

export function AttendanceRow({
  entry,
  index,
  saveStatus,
  onSelect,
}: {
  entry: AttendanceRosterEntry
  index: number
  saveStatus: SaveStatus
  onSelect: (studentId: string, status: AttendanceStatus) => void
}) {
  const t = useTranslations('app')
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const current = ATTENDANCE_STATUS_OPTIONS.findIndex((opt) => opt.value === entry.status)

  function onGroupKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    event.stopPropagation()
    const next =
      (Math.max(0, current) + step + ATTENDANCE_STATUS_OPTIONS.length) %
      ATTENDANCE_STATUS_OPTIONS.length
    const option = ATTENDANCE_STATUS_OPTIONS[next]
    if (!option) return
    onSelect(entry.studentId, option.value)
    refs.current[next]?.focus()
  }

  return (
    <li className="yd-j-att-row" data-row={index}>
      <div className="yd-j-att-student">
        <span className="yd-j-att-no">{index + 1}</span>
        <Avatar name={entry.fullName} size="sm" />
        <span className="yd-j-att-name">{entry.fullName}</span>
        {saveStatus !== 'idle' ? (
          <span
            role="status"
            aria-live="polite"
            className="yd-j-row-save"
            data-status={saveStatus}
          >
            {saveStatus === 'saving' ? (
              <>
                <Loader2 size={12} strokeWidth={1.75} className="yd-spin" aria-hidden="true" />
                <span>{t('kit.saveState.saving')}</span>
              </>
            ) : saveStatus === 'saved' ? (
              <>
                <Check size={12} strokeWidth={1.75} aria-hidden="true" />
                <span>{t('kit.saveState.saved')}</span>
              </>
            ) : (
              <>
                <CloudOff size={12} strokeWidth={1.75} aria-hidden="true" />
                <span>{t('kit.saveState.failed')}</span>
              </>
            )}
          </span>
        ) : null}
      </div>

      <div
        className="yd-j-att-group"
        role="radiogroup"
        aria-label={t('journal.attendance.statusGroup', { name: entry.fullName })}
        onKeyDown={onGroupKeyDown}
      >
        {ATTENDANCE_STATUS_OPTIONS.map((option, optIdx) => {
          const checked = option.value === entry.status
          const label = t(`journal.attendance.${option.key}`)
          return (
            <button
              key={option.value}
              ref={(node) => {
                refs.current[optIdx] = node
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={t('journal.attendance.markAria', { status: label, name: entry.fullName })}
              tabIndex={checked || (current < 0 && optIdx === 0) ? 0 : -1}
              data-status={option.key}
              className="yd-j-att-opt"
              onClick={() => onSelect(entry.studentId, option.value)}
            >
              {label}
            </button>
          )
        })}
      </div>
    </li>
  )
}
