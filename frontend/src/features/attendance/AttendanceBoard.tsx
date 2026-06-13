'use client'

import { useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { motion, useReducedMotion } from 'framer-motion'
import { CheckCheck } from 'lucide-react'
import type { AttendanceStatus } from '@app/types'
import {
  AppButton,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
  MonthCalendar,
  cn,
} from '@app/ui'
import { spring } from '@/lib/motion'
import { useAttendanceRoster, useMonthlyAttendance, useUpsertAttendance } from './hooks'

const STATUSES: Array<{ value: AttendanceStatus; key: string; active: string; dot: string }> = [
  { value: 'PRESENT', key: 'present', active: 'bg-success text-success-foreground', dot: 'bg-success' },
  { value: 'ABSENT', key: 'absent', active: 'bg-destructive text-destructive-foreground', dot: 'bg-destructive' },
  { value: 'LATE', key: 'late', active: 'bg-warning text-warning-foreground', dot: 'bg-warning' },
  { value: 'EXCUSED', key: 'excused', active: 'bg-info text-info-foreground', dot: 'bg-info' },
]

function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function AttendanceBoard({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.attendance')
  const tc = useTranslations('classroom.common')
  const locale = useLocale()
  const reduce = useReducedMotion()
  const [date, setDate] = useState(todayIso)
  const [month, setMonth] = useState(() => todayIso().slice(0, 7))

  const roster = useAttendanceRoster(classroomId, date)
  const monthly = useMonthlyAttendance(classroomId, month)
  const upsert = useUpsertAttendance(classroomId)

  const entries = useMemo(() => roster.data?.roster ?? [], [roster.data])

  const counts = useMemo(() => {
    const c = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0, marked: 0 }
    for (const e of entries) {
      if (e.status) {
        c[e.status] += 1
        c.marked += 1
      }
    }
    return c
  }, [entries])

  function setStatus(studentId: string, status: AttendanceStatus) {
    upsert.mutate({ date, entries: [{ studentId, status }] })
  }
  function markAllPresent() {
    if (entries.length === 0) return
    upsert.mutate({
      date,
      entries: entries.map((e) => ({ studentId: e.studentId, status: 'PRESENT' })),
    })
  }

  const getDayMeta = useMemo(
    () => (d: string) => {
      const day = monthly.data?.[d]
      if (!day || day.rate === null) return undefined
      const pct = Math.round(day.rate * 100)
      const cls =
        day.rate >= 0.9 ? 'bg-success/25' : day.rate >= 0.75 ? 'bg-warning/25' : 'bg-destructive/25'
      return { className: cls, label: t('rate', { rate: pct }) }
    },
    [monthly.data, t],
  )

  const dateLabel = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${date}T00:00:00`))

  return (
    <div className="grid gap-4 pt-4 lg:grid-cols-[20rem_1fr]">
      <Card className="h-fit">
        <CardHeader className="py-3">
          <CardTitle className="text-sm">{t('heatmap')}</CardTitle>
        </CardHeader>
        <CardContent>
          <MonthCalendar
            month={month}
            selected={date}
            onSelect={(d) => {
              setDate(d)
              setMonth(d.slice(0, 7))
            }}
            onMonthChange={setMonth}
            getDayMeta={getDayMeta}
            locale={locale}
          />
        </CardContent>
      </Card>

      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-display text-lg font-medium tracking-[-0.01em]">{dateLabel}</p>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {t('marked', { done: counts.marked, total: entries.length })}
            </p>
          </div>
          <AppButton
            variant="outline"
            size="sm"
            onClick={markAllPresent}
            disabled={entries.length === 0}
          >
            <CheckCheck className="mr-1.5 h-4 w-4" />
            {t('markAllPresent')}
          </AppButton>
        </div>

        {/* Day summary */}
        {entries.length > 0 ? (
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 rounded-lg border border-border bg-card px-3 py-2">
            {STATUSES.map((s) => (
              <span key={s.value} className="inline-flex items-center gap-2 text-xs">
                <span className={cn('size-2.5 rounded-full', s.dot)} aria-hidden="true" />
                <span className="text-muted-foreground">{t(s.key)}</span>
                <span className="font-medium tabular-nums">{counts[s.value]}</span>
              </span>
            ))}
          </div>
        ) : null}

        {roster.isLoading ? (
          <LoadingState />
        ) : roster.isError ? (
          <ErrorState title={tc('loadFailed')} onRetry={() => roster.refetch()} />
        ) : entries.length === 0 ? (
          <EmptyState title={t('empty')} />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
            {entries.map((e) => (
              <li
                key={e.studentId}
                className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <span className="truncate text-sm font-medium">{e.fullName}</span>
                <div className="grid shrink-0 grid-cols-4 gap-1 sm:flex sm:gap-1">
                  {STATUSES.map((s) => {
                    const isActive = e.status === s.value
                    return (
                      <motion.button
                        key={s.value}
                        type="button"
                        onClick={() => setStatus(e.studentId, s.value)}
                        {...(reduce ? {} : { whileTap: { scale: 0.92 } })}
                        transition={spring.snappy}
                        aria-pressed={isActive}
                        aria-label={t('markAria', { status: t(s.key), name: e.fullName })}
                        className={cn(
                          'h-11 rounded-md border text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:px-2.5',
                          isActive
                            ? cn(s.active, 'border-transparent')
                            : 'border-border text-muted-foreground hover:bg-secondary hover:text-foreground',
                        )}
                      >
                        {t(s.key)}
                      </motion.button>
                    )
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
