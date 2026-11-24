'use client'

import { useRef, type KeyboardEvent } from 'react'
import { useTranslations } from 'next-intl'
import { Keyboard, Users } from 'lucide-react'
import type { AttendanceRosterEntry, AttendanceStatus } from '@app/types'
import { Card, Empty, Kbd, LinkButton, LoadingRows, Problem, type SaveStatus } from '@/components/desk'
import { routes } from '@/lib/routes'
import { attendanceStatusForKey } from '../journal-keys'
import { ATTENDANCE_STATUS_OPTIONS, AttendanceRow } from './AttendanceRow'

export function AttendanceList({
  classroomId,
  status,
  entries,
  rowSaves,
  onSelectStatus,
  onRetry,
}: {
  classroomId: string
  status: 'loading' | 'error' | 'ready'
  entries: AttendanceRosterEntry[]
  rowSaves: ReadonlyMap<string, SaveStatus>
  onSelectStatus: (studentId: string, value: AttendanceStatus) => void
  onRetry: () => void
}) {
  const t = useTranslations('app')
  const listRef = useRef<HTMLOListElement>(null)

  function focusRow(index: number) {
    const row = listRef.current?.querySelector<HTMLElement>(`[data-row="${index}"]`)
    const target =
      row?.querySelector<HTMLElement>('[aria-checked="true"]') ??
      row?.querySelector<HTMLElement>('[role="radio"]')
    target?.focus()
  }

  function onRosterKeyDown(event: KeyboardEvent<HTMLOListElement>) {
    const target = event.target as HTMLElement
    if (target.closest('input, textarea, select')) return
    const row = target.closest<HTMLElement>('[data-row]')
    if (!row) return
    const index = Number(row.dataset.row)

    const mapped = attendanceStatusForKey(event.key)
    if (mapped) {
      event.preventDefault()
      const entry = entries[index]
      if (entry) onSelectStatus(entry.studentId, mapped)
      if (index < entries.length - 1) {
        window.requestAnimationFrame(() => focusRow(index + 1))
      }
      return
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = index + (event.key === 'ArrowDown' ? 1 : -1)
      if (next >= 0 && next < entries.length) focusRow(next)
    }
  }

  if (status === 'loading') {
    return (
      <Card className="yd-j-att-card">
        <LoadingRows rows={6} label={t('common.loading')} />
      </Card>
    )
  }

  if (status === 'error') {
    return (
      <Card className="yd-j-att-card">
        <Problem
          title={t('journal.attendance.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      </Card>
    )
  }

  if (entries.length === 0) {
    return (
      <Card className="yd-j-att-card">
        <Empty
          icon={<Users size={22} strokeWidth={1.75} />}
          title={t('journal.attendance.emptyTitle')}
          body={t('journal.attendance.emptyBody')}
          action={
            <LinkButton tone="primary" href={routes.classStudents(classroomId)}>
              {t('journal.attendance.goToStudents')}
            </LinkButton>
          }
        />
      </Card>
    )
  }

  return (
    <>
      <Card className="yd-j-att-card">
        <ol
          ref={listRef}
          className="yd-j-att-list"
          aria-label={t('journal.attendance.rosterLabel')}
          onKeyDown={onRosterKeyDown}
        >
          {entries.map((entry, index) => (
            <AttendanceRow
              key={entry.studentId}
              entry={entry}
              index={index}
              saveStatus={rowSaves.get(entry.studentId) ?? 'idle'}
              onSelect={onSelectStatus}
            />
          ))}
        </ol>
      </Card>

      <p className="yd-j-kbd-bar">
        <Keyboard size={16} strokeWidth={1.75} aria-hidden="true" />
        <span>{t('journal.attendance.keysHint')}</span>
        {ATTENDANCE_STATUS_OPTIONS.map((opt) => (
          <span key={opt.value} className="yd-j-kbd-item">
            <Kbd>{opt.hotkey}</Kbd>
            <span>{t(`journal.attendance.${opt.key}`)}</span>
          </span>
        ))}
        <span className="yd-j-kbd-item">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd>
          <span>{t('journal.attendance.keysNav')}</span>
        </span>
      </p>
    </>
  )
}
