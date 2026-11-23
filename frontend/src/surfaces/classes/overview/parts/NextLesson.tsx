'use client'

import { Calendar, ClipboardCheck, Radio } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import { Card, Chip, LinkButton, Skeleton } from '@/components/desk'
import { eventTopic } from '@/features/classrooms/class-pulse'
import { formatTime } from '@/lib/dates'
import { routes } from '@/lib/routes'
import { useDayLabel } from '@/lib/use-day-label'
import { localDateKey, prepState } from '@/surfaces/today/today-model'

export interface NextLessonProps {
  classroomId: string
  className: string
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  loading: boolean
  now: Date | null
  event: CalendarEventItem | null
}

export function NextLesson({
  classroomId,
  className,
  subject,
  gradeLevel,
  loading,
  now,
  event,
}: NextLessonProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const dayLabel = useDayLabel()

  if (loading || !now) {
    return (
      <Card as="section" className="yd-overview-next" aria-label={t('classes.overview.nextTitle')}>
        <Skeleton width={96} height={14} />
        <Skeleton width="58%" height={24} />
        <Skeleton width="42%" height={15} />
        <div className="yd-overview-actions">
          <Skeleton width={132} height={40} radius={999} />
          <Skeleton width={144} height={40} radius={999} />
        </div>
      </Card>
    )
  }

  if (!event) {
    const prepareHref = routes.create({
      kind: 'lesson',
      classroomId,
      ...(subject ? { subject } : {}),
      ...(gradeLevel ? { grade: gradeLevel } : {}),
    })
    return (
      <Card as="section" className="yd-overview-next" aria-labelledby="cls-ov-next">
        <p id="cls-ov-next" className="yd-overview-next-kicker">
          {t('classes.overview.nextTitle')}
        </p>
        <div>
          <h2 className="yd-overview-next-title">{t('classes.overview.nextNoneTitle')}</h2>
          <p className="yd-overview-next-meta">{t('classes.overview.nextNoneBody')}</p>
        </div>
        <div className="yd-overview-actions">
          <LinkButton tone="assist" href={prepareHref}>
            {t('classes.overview.recentPrepareAction')}
          </LinkButton>
          <LinkButton
            tone="quiet"
            href={routes.week()}
            icon={<Calendar size={16} strokeWidth={1.75} aria-hidden="true" />}
          >
            {t('classes.overview.nextOpenWeek')}
          </LinkButton>
        </div>
      </Card>
    )
  }

  const start = new Date(event.startsAt)
  const end = new Date(event.endsAt)
  const isNow = now.getTime() >= start.getTime() && now.getTime() < end.getTime()
  const prep = prepState(event)
  const topic = eventTopic(event.title, className)
  const dateKey = localDateKey(start)
  const whenText = `${dayLabel(start, { time: false })} · ${formatTime(start, locale)}–${formatTime(end, locale)}`
  const metaText = [whenText, event.location].filter(Boolean).join(' · ')

  const prepareHref = routes.create({
    kind: 'lesson',
    classroomId,
    ...(subject ? { subject } : {}),
    ...(gradeLevel ? { grade: gradeLevel } : {}),
    ...(topic ? { topic } : {}),
    event: event.id,
  })

  return (
    <Card as="section" className="yd-overview-next" aria-labelledby="cls-ov-next">
      <div className="yd-overview-next-top">
        <p id="cls-ov-next" className="yd-overview-next-kicker">
          {isNow ? t('classes.overview.nextNow') : t('classes.overview.nextTitle')}
        </p>
        {prep === 'draft' ? (
          <Chip tone="amber" dot>
            {t('classes.overview.nextDraftReady')}
          </Chip>
        ) : prep === 'ready' ? (
          <Chip tone="green" dot>
            {t('classes.overview.nextPlanReady')}
          </Chip>
        ) : null}
      </div>

      <div>
        <h2 className="yd-overview-next-title">
          {event.lessonPlan?.title ?? topic ?? event.title}
        </h2>
        <p className="yd-overview-next-meta">{metaText}</p>
      </div>

      <div className="yd-overview-actions">
        {prep === 'ready' && event.lessonPlan ? (
          <LinkButton tone="primary" href={routes.doc('lesson', event.lessonPlan.id)}>
            {t('classes.overview.nextOpenPlan')}
          </LinkButton>
        ) : prep === 'draft' && event.lessonPlan ? (
          <LinkButton tone="assist" href={routes.doc('lesson', event.lessonPlan.id)}>
            {t('classes.overview.nextReview')}
          </LinkButton>
        ) : (
          <LinkButton tone="assist" href={prepareHref}>
            {t('classes.overview.nextPrepare')}
          </LinkButton>
        )}

        <LinkButton
          tone="quiet"
          href={routes.classJournal(classroomId, { view: 'attendance', date: dateKey })}
          icon={<ClipboardCheck size={16} strokeWidth={1.75} aria-hidden="true" />}
        >
          {t('classes.overview.nextTakeAttendance')}
        </LinkButton>

        <LinkButton
          tone="ghost"
          href={routes.live({
            event: event.id,
            classroomId,
            ...(event.lessonPlan ? { lesson: event.lessonPlan.id } : {}),
          })}
          icon={<Radio size={16} strokeWidth={1.75} aria-hidden="true" />}
        >
          {t('classes.overview.nextStartLive')}
        </LinkButton>
      </div>
    </Card>
  )
}
