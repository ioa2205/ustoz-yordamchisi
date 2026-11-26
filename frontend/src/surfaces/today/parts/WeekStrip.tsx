'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { WidgetStatus } from '@/components/dashboard/model'
import { Card, CardHead } from '@/components/desk/Card'
import { Skeleton } from '@/components/desk/Loading'
import { Problem } from '@/components/desk/States'
import { routes } from '@/lib/routes'
import { localDateKey, type PrepState, type WeekDay } from '../today-model'

export interface WeekStripProps {
  status: WidgetStatus
  now: Date | null
  days: WeekDay[]
  onRetry: () => void
}

function PrepDot({ prep }: { prep: PrepState }) {
  if (prep === 'ready' || prep === 'draft') {
    return <span className="yd-today-dot" data-prep={prep} aria-hidden="true" />
  }
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" fill="none" aria-hidden="true" className="yd-today-dot-svg">
      <circle cx="4" cy="4" r="3" stroke="var(--yd-ink-3)" strokeWidth="1.5" />
    </svg>
  )
}

export function WeekStrip({ status, now, days, onRetry }: WeekStripProps) {
  const t = useTranslations('app')
  const todayKey = now ? localDateKey(now) : null

  return (
    <Card as="section" className="yd-today-week-card">
      <CardHead
        title={t('today.week.title')}
        actions={
          <Link href={routes.week()} className="yd-today-card-link">
            {t('today.week.openWeek')}
          </Link>
        }
      />

      {status === 'loading' || !now ? (
        <div className="yd-today-week-grid" role="status" aria-label={t('states.loading')}>
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <Skeleton key={idx} width="100%" height={78} radius={16} />
          ))}
        </div>
      ) : status === 'error' ? (
        <Problem
          title={t('today.timeline.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      ) : (
        <div className="yd-today-week-grid" data-cols={days.length}>
          {days.map((day) => {
            const isToday = day.date === todayKey
            const dayNum = Number(day.date.split('-')[2])
            const dayLabel = t(`today.week.days.d${day.dayOfWeek}`)
            return (
              <Link
                key={day.date}
                href={routes.week({ date: day.date })}
                prefetch={false}
                className="yd-today-week-day"
                data-today={isToday ? '' : undefined}
              >
                <span className="yd-today-week-head">
                  <span className="yd-today-week-name">{dayLabel}</span>
                  <span className="yd-today-week-num yd-num">{dayNum}</span>
                </span>
                <span className="yd-today-week-count">
                  {t('today.week.lessonsCount', { count: day.lessonCount })}
                </span>
                {day.preps.length > 0 ? (
                  <span className="yd-today-week-dots" aria-hidden="true">
                    {day.preps.slice(0, 6).map((prep, index) => (
                      <PrepDot key={index} prep={prep} />
                    ))}
                  </span>
                ) : null}
              </Link>
            )
          })}
        </div>
      )}
    </Card>
  )
}
