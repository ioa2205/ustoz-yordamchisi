'use client'

import { useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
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
import { useAttendanceRoster, useMonthlyAttendance, useUpsertAttendance } from './hooks'

const STATUSES: Array<{ value: AttendanceStatus; key: string; active: string }> = [
  { value: 'PRESENT', key: 'present', active: 'bg-success text-success-foreground' },
  { value: 'ABSENT', key: 'absent', active: 'bg-destructive text-destructive-foreground' },
  { value: 'LATE', key: 'late', active: 'bg-warning text-warning-foreground' },
  { value: 'EXCUSED', key: 'excused', active: 'bg-info text-info-foreground' },
]

function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function AttendanceBoard({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.attendance')
  const tc = useTranslations('classroom.common')
  const locale = useLocale()
  const [date, setDate] = useState(todayIso)
  const [month, setMonth] = useState(() => todayIso().slice(0, 7))

  const roster = useAttendanceRoster(classroomId, date)
  const monthly = useMonthlyAttendance(classroomId, month)
  const upsert = useUpsertAttendance(classroomId)

  const entries = roster.data?.roster ?? []

  function setStatus(studentId: string, status: AttendanceStatus) {
    upsert.mutate({ date, entries: [{ studentId, status }] })
  }
  function markAllPresent() {
    if (entries.length === 0) return
    upsert.mutate({ date, entries: entries.map((e) => ({ studentId: e.studentId, status: 'PRESENT' })) })
  }

  const getDayMeta = useMemo(
    () => (d: string) => {
      const day = monthly.data?.[d]
      if (!day || day.rate === null) return undefined
      const pct = Math.round(day.rate * 100)
      const cls =
        day.rate >= 0.9
          ? 'bg-success/25'
          : day.rate >= 0.75
            ? 'bg-warning/25'
            : 'bg-destructive/25'
      return { className: cls, label: t('rate', { rate: pct }) }
    },
    [monthly.data, t],
  )

  return (
    <div className="grid gap-4 pt-4 lg:grid-cols-[20rem_1fr]">
      <Card>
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
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">{date}</p>
          <AppButton variant="outline" size="sm" onClick={markAllPresent} disabled={entries.length === 0}>
            {t('markAllPresent')}
          </AppButton>
        </div>

        {roster.isLoading ? (
          <LoadingState />
        ) : roster.isError ? (
          <ErrorState title={tc('loadFailed')} onRetry={() => roster.refetch()} />
        ) : entries.length === 0 ? (
          <EmptyState title={t('empty')} />
        ) : (
          <div className="divide-y rounded-lg border">
            {entries.map((e) => (
              <div key={e.studentId} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="truncate text-sm">{e.fullName}</span>
                <div className="flex shrink-0 gap-1">
                  {STATUSES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => setStatus(e.studentId, s.value)}
                      className={cn(
                        'rounded-md border px-2 py-1 text-xs font-medium transition-colors',
                        e.status === s.value
                          ? s.active
                          : 'text-muted-foreground hover:bg-accent-50',
                      )}
                    >
                      {t(s.key)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
