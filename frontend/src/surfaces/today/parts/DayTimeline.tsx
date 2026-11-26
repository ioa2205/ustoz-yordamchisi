'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import type { DashboardClassroom, WidgetStatus } from '@/components/dashboard/model'
import { LinkButton } from '@/components/desk/Button'
import { Card, CardHead } from '@/components/desk/Card'
import { Chip } from '@/components/desk/Chip'
import { LoadingRows } from '@/components/desk/Loading'
import { Empty, Problem } from '@/components/desk/States'
import { Timeline, TimelineRow } from '@/components/desk/Timeline'
import { formatTime } from '@/lib/dates'
import { routes } from '@/lib/routes'
import { describeEventLines, localDateKey, type AgendaRow } from '../today-model'

export interface DayTimelineProps {
  status: WidgetStatus
  now: Date | null
  rows: AgendaRow[]
  classrooms: ReadonlyMap<string, DashboardClassroom>
  onRetry: () => void
}

function ScheduleMiniature() {
  return (
    <svg width="88" height="56" viewBox="0 0 88 56" fill="none" aria-hidden="true" className="yd-today-mini">
      <rect x="4" y="6" width="80" height="12" rx="6" fill="var(--yd-fill-2)" />
      <rect x="4" y="24" width="60" height="12" rx="6" fill="var(--yd-sky-wash)" />
      <rect x="4" y="42" width="70" height="10" rx="5" fill="var(--yd-fill)" />
    </svg>
  )
}

function GoogleGlyph() {
  return (
    <span className="yd-today-g" aria-hidden="true">
      G
    </span>
  )
}

export function DayTimeline({ status, now, rows, classrooms, onRetry }: DayTimelineProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const todayKey = now ? localDateKey(now) : undefined

  return (
    <Card as="section">
      <CardHead
        title={t('today.timeline.title')}
        actions={
          <Link href={routes.week()} prefetch={false} className="yd-today-card-link">
            {t('today.week.openWeek')}
          </Link>
        }
      />

      {status === 'loading' || !now ? (
        <LoadingRows rows={3} label={t('states.loading')} />
      ) : status === 'error' ? (
        <Problem
          title={t('today.timeline.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      ) : rows.length === 0 ? (
        <Empty
          mark={<ScheduleMiniature />}
          title={t('today.timeline.emptyTitle')}
          body={t('today.timeline.emptyBody')}
          action={
            <LinkButton href={routes.week()} tone="quiet" size="sm">
              {t('today.now.openWeek')}
            </LinkButton>
          }
        />
      ) : (
        <Timeline>
          {rows.map(({ event, state, prep }) => {
            const lines = describeEventLines(event, classrooms)
            const time = event.allDay
              ? t('today.timeline.allDay')
              : formatTime(new Date(event.startsAt), locale)
            const metaParts = [lines.subject, lines.topic, event.location].filter(
              (part): part is string => Boolean(part && part.trim().length > 0),
            )
            const href =
              event.lessonPlan && event.type === 'LESSON'
                ? routes.doc('lesson', event.lessonPlan.id)
                : event.type === 'GOOGLE'
                  ? undefined
                  : routes.week({ date: todayKey, event: event.id })

            let badge = null
            if (state === 'past') {
              badge = <Chip tone="green">{t('today.timeline.done')}</Chip>
            } else if (event.type === 'GOOGLE') {
              badge = <Chip icon={<GoogleGlyph />}>{t('today.timeline.google')}</Chip>
            } else if (prep === 'ready') {
              badge = (
                <Chip tone="green" dot>
                  {t('today.now.planReady')}
                </Chip>
              )
            } else if (prep === 'draft') {
              badge = (
                <Chip tone="amber" dot>
                  {t('today.now.draftReady')}
                </Chip>
              )
            } else if (prep === 'none') {
              badge = <Chip dot>{t('today.now.notPrepared')}</Chip>
            } else if (event.type === 'MEETING') {
              badge = <Chip>{t('today.timeline.meeting')}</Chip>
            } else if (event.type === 'PERSONAL') {
              badge = <Chip tone="green">{t('today.timeline.personal')}</Chip>
            } else {
              badge = <Chip>{t('today.timeline.other')}</Chip>
            }

            const rowState: 'past' | 'now' | 'upcoming' =
              state === 'past' ? 'past' : state === 'now' ? 'now' : 'upcoming'

            return (
              <TimelineRow
                key={event.id}
                time={time}
                title={lines.primary}
                meta={metaParts.length > 0 ? metaParts.join(' · ') : undefined}
                status={badge}
                state={rowState}
                href={href}
              />
            )
          })}
        </Timeline>
      )}
    </Card>
  )
}
