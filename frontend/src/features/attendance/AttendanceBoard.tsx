'use client'

import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { CalendarDays, CheckCheck, ChevronLeft, ChevronRight, Keyboard, Users } from 'lucide-react'
import type { AttendanceStatus } from '@app/types'
import {
  Button,
  Empty,
  Initials,
  LinkButton,
  LoadingRows,
  Problem,
  SaveState,
  StatStrip,
  UaPopover,
  type SaveStatus,
} from '@/components/ua'
import { formatLongDate } from '@/lib/dates'
import { useAttendanceRoster, useMonthlyAttendance, useUpsertAttendance } from './hooks'
import { MiniMonth, isoDay } from './MiniMonth'
import { routes } from '@/lib/routes'

const STATUSES: Array<{ value: AttendanceStatus; key: 'present' | 'late' | 'absent' | 'excused'; hotkey: string }> = [
  { value: 'PRESENT', key: 'present', hotkey: '1' },
  { value: 'LATE', key: 'late', hotkey: '2' },
  { value: 'ABSENT', key: 'absent', hotkey: '3' },
  { value: 'EXCUSED', key: 'excused', hotkey: '4' },
]

const cap = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  return isoDay(new Date(y, m - 1, d + delta))
}

/**
 * A class's attendance for one day (concept 32). One tap per pupil, saved at
 * once; on a keyboard, 1–4 marks the focused pupil and moves on, ↑/↓ steps
 * between pupils. The day switcher opens a month tinted by how each day went.
 */
export function AttendanceBoard({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.attendance')
  const common = useTranslations('common')
  const locale = useLocale()
  const today = isoDay(new Date())
  const [date, setDate] = useState(today)
  const [month, setMonth] = useState(() => today.slice(0, 7))
  const [monthOpen, setMonthOpen] = useState(false)

  const roster = useAttendanceRoster(classroomId, date)
  // ~22 requests a month (no aggregate endpoint), so only while the month is open.
  const monthly = useMonthlyAttendance(monthOpen ? classroomId : undefined, month)
  const upsert = useUpsertAttendance(classroomId)

  const entries = useMemo(() => roster.data?.roster ?? [], [roster.data])
  const counts = useMemo(() => {
    const c = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0, marked: 0 }
    for (const entry of entries) {
      if (entry.status) {
        c[entry.status] += 1
        c.marked += 1
      }
    }
    return c
  }, [entries])

  const rowsRef = useRef<HTMLOListElement>(null)

  function setStatus(studentId: string, status: AttendanceStatus) {
    upsert.mutate({ date, entries: [{ studentId, status }] })
  }
  function markAllPresent() {
    if (entries.length === 0) return
    upsert.mutate({ date, entries: entries.map((entry) => ({ studentId: entry.studentId, status: 'PRESENT' })) })
  }

  /** Focus a pupil's row control (their chosen status, or the first). */
  function focusRow(index: number) {
    const row = rowsRef.current?.querySelector<HTMLElement>(`[data-row="${index}"]`)
    const target = row?.querySelector<HTMLElement>('[aria-checked="true"]') ?? row?.querySelector<HTMLElement>('[role="radio"]')
    target?.focus()
  }

  function onRosterKeyDown(event: KeyboardEvent<HTMLOListElement>) {
    const target = event.target as HTMLElement
    if (target.closest('input, textarea, select')) return
    const row = target.closest<HTMLElement>('[data-row]')
    if (!row) return
    const index = Number(row.dataset.row)
    const status = STATUSES.find((s) => s.hotkey === event.key)
    if (status) {
      event.preventDefault()
      const entry = entries[index]
      if (entry) setStatus(entry.studentId, status.value)
      if (index < entries.length - 1) requestAnimationFrame(() => focusRow(index + 1))
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = index + (event.key === 'ArrowDown' ? 1 : -1)
      if (next >= 0 && next < entries.length) focusRow(next)
    }
  }

  const dayMeta = (day: string) => {
    const info = monthly.data?.[day]
    if (!info || info.rate === null) return undefined
    const pct = Math.round(info.rate * 100)
    return {
      heat: info.rate >= 0.9 ? ('high' as const) : info.rate >= 0.75 ? ('mid' as const) : ('low' as const),
      label: t('rate', { rate: pct }),
    }
  }

  const status: SaveStatus = upsert.isPending ? 'saving' : upsert.isError ? 'failed' : upsert.isSuccess ? 'saved' : 'idle'
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const dateLabel = cap(formatLongDate(new Date(y, m - 1, d), locale))

  return (
    <>
      <div className="ua-toolbar ua-in">
        <div className="ua-daypick">
          <Button size="sm" iconOnly aria-label={t('prevDay')} onClick={() => setDate((day) => shiftDay(day, -1))}>
            <ChevronLeft size={18} aria-hidden="true" />
          </Button>
          <UaPopover
            open={monthOpen}
            onOpenChange={(open) => {
              setMonthOpen(open)
              if (open) setMonth(date.slice(0, 7))
            }}
            label={t('monthLabel')}
            trigger={
              <Button size="sm" icon={<CalendarDays size={17} aria-hidden="true" />} aria-label={`${t('pickDate')}: ${dateLabel}`}>
                {dateLabel}
              </Button>
            }
          >
            <MiniMonth
              month={month}
              selected={date}
              onMonthChange={setMonth}
              onSelect={(day) => {
                setDate(day)
                setMonthOpen(false)
              }}
              dayMeta={dayMeta}
              labels={{ prev: t('prevMonth'), next: t('nextMonth') }}
            />
          </UaPopover>
          <Button size="sm" iconOnly aria-label={t('nextDay')} onClick={() => setDate((day) => shiftDay(day, 1))}>
            <ChevronRight size={18} aria-hidden="true" />
          </Button>
          {date !== today ? (
            <Button size="sm" tone="ghost" onClick={() => setDate(today)}>
              {t('today')}
            </Button>
          ) : null}
        </div>
        <div className="ua-toolbar-end">
          <SaveState
            status={status}
            labels={{ saving: common('saving'), saved: common('saved'), failed: common('saveFailed') }}
          />
          <Button
            size="sm"
            icon={<CheckCheck size={17} aria-hidden="true" />}
            onClick={markAllPresent}
            disabled={entries.length === 0}
          >
            {t('markAllPresent')}
          </Button>
        </div>
      </div>

      {entries.length > 0 ? (
        <StatStrip
          className="ua-att-stats"
          items={[
            { key: 'pupils', label: t('statPupils'), value: entries.length },
            { key: 'present', label: t('present'), value: counts.PRESENT, tone: 'ok' },
            { key: 'late', label: t('late'), value: counts.LATE, tone: counts.LATE ? 'warn' : undefined },
            { key: 'absent', label: t('absent'), value: counts.ABSENT, tone: counts.ABSENT ? 'danger' : undefined },
            { key: 'excused', label: t('excused'), value: counts.EXCUSED },
          ]}
        />
      ) : null}

      <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-busy={roster.isLoading || undefined}>
        {roster.isLoading ? (
          <LoadingRows rows={6} label={common('loading')} />
        ) : roster.isError ? (
          <Problem title={t('errorTitle')} retryLabel={common('retry')} onRetry={() => void roster.refetch()} />
        ) : entries.length === 0 ? (
          <Empty
            icon={<Users size={22} />}
            title={t('emptyTitle')}
            body={t('emptyBody')}
            action={<LinkButton href={routes.classStudents(classroomId)}>{common('open')}</LinkButton>}
          />
        ) : (
          <>
            <p className="ua-hint ua-att-count" aria-live="polite">
              {t('marked', { done: counts.marked, total: entries.length })}
            </p>
            <ol ref={rowsRef} className="ua-att" aria-label={t('rosterLabel')} onKeyDown={onRosterKeyDown}>
              {entries.map((entry, index) => (
                <li key={entry.studentId} className="ua-att-row" data-row={index}>
                  <span className="ua-att-no">{index + 1}</span>
                  <Initials name={entry.fullName} size="sm" />
                  <span className="ua-att-name">{entry.fullName}</span>
                  <StatusPicker
                    name={entry.fullName}
                    value={entry.status}
                    onChange={(value) => setStatus(entry.studentId, value)}
                  />
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      {entries.length > 0 ? (
        <p className="ua-foot ua-desk-only">
          <Keyboard size={17} aria-hidden="true" />
          <span>{t('keysHint')}</span>
          {STATUSES.map((s) => (
            <span key={s.value} className="ua-att-key">
              <kbd className="ua-kbd">{s.hotkey}</kbd>
              {t(s.key)}
            </span>
          ))}
          <span className="ua-att-key">
            <kbd className="ua-kbd">↑</kbd>
            <kbd className="ua-kbd">↓</kbd>
            {t('keysNav')}
          </span>
        </p>
      ) : null}
    </>
  )
}

/** Four statuses as one radio group; arrows move the choice, as radios do. */
function StatusPicker({
  name,
  value,
  onChange,
}: {
  name: string
  value: AttendanceStatus | null
  onChange: (value: AttendanceStatus) => void
}) {
  const t = useTranslations('classroom.attendance')
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const current = STATUSES.findIndex((s) => s.value === value)

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    event.stopPropagation()
    const next = (Math.max(0, current) + step + STATUSES.length) % STATUSES.length
    const option = STATUSES[next]!
    onChange(option.value)
    refs.current[next]?.focus()
  }

  return (
    <div className="ua-att-pick" role="radiogroup" aria-label={t('statusGroup', { name })} onKeyDown={onKeyDown}>
      {STATUSES.map((status, index) => {
        const checked = status.value === value
        return (
          <button
            key={status.value}
            ref={(node) => {
              refs.current[index] = node
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={t('markAria', { status: t(status.key), name })}
            tabIndex={checked || (current < 0 && index === 0) ? 0 : -1}
            data-status={status.key}
            onClick={() => onChange(status.value)}
          >
            {t(status.key)}
          </button>
        )
      })}
    </div>
  )
}
