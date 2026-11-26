'use client'

import { useLocale, useTranslations } from 'next-intl'
import { Skeleton } from '@/components/desk/Loading'
import { formatLongDate } from '@/lib/dates'
import { partOfDay, type PartOfDay } from '../today-model'
import { WindowLight } from './WindowLight'

/** What the server could render before the clock is known on the client. */
export interface TodayHeaderInitial {
  period: PartOfDay
  date: string
}

export interface TodayHeaderProps {
  firstName: string | null
  now: Date | null
  /** Server-rendered greeting, shown until `now` arrives (same markup). */
  initial?: TodayHeaderInitial | null | undefined
  totalLessons: number
  unprepared: number
  firstRun: boolean
  scheduleLoading: boolean
}

export function TodayHeader({
  firstName,
  now,
  initial,
  totalLessons,
  unprepared,
  firstRun,
  scheduleLoading,
}: TodayHeaderProps) {
  const t = useTranslations('app')
  const locale = useLocale()

  const shown = now ? { period: partOfDay(now), date: formatLongDate(now, locale) } : initial

  if (!shown) {
    return (
      <header className="yd-today-head">
        <WindowLight />
        <div className="yd-today-head-inner" role="status" aria-label={t('states.loading')}>
          <h1 className="yd-sr">{t('shell.nav.today')}</h1>
          <Skeleton width={160} height={14} />
          <Skeleton width="min(520px, 88%)" height={40} radius={12} />
        </div>
      </header>
    )
  }

  const { period, date: dateLabel } = shown
  // Before the clock, the counts aren't known yet: same skeleton as loading.
  const summaryLoading = !now || scheduleLoading
  const greeting = firstName
    ? t(`today.greeting.${period}`, { name: firstName })
    : t(`today.greeting.${period}Anon`)

  let summary: string
  if (firstRun) {
    summary = t('today.summary.firstRun')
  } else if (summaryLoading) {
    summary = ''
  } else if (totalLessons === 0) {
    summary = t('today.summary.noneToday')
  } else if (unprepared > 0) {
    summary = t('today.summary.someUnprepared', { count: totalLessons, unprepared })
  } else {
    summary = t('today.summary.allReady', { count: totalLessons })
  }

  return (
    <header className="yd-today-head">
      <WindowLight />
      <div className="yd-today-head-inner">
        <p className="yd-today-date">{dateLabel}</p>
        <h1 className="yd-today-title">
          {greeting}{' '}
          {summaryLoading && !firstRun ? (
            <Skeleton width={220} height={28} radius={10} className="yd-today-summary-skel" />
          ) : (
            <span className="yd-soft">{summary}</span>
          )}
        </h1>
      </div>
    </header>
  )
}
