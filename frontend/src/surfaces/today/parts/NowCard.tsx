'use client'

import { ArrowRight, Calendar, ClipboardCheck, Radio } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { DashboardClassroom, WidgetStatus } from '@/components/dashboard/model'
import { LinkButton } from '@/components/desk/Button'
import { Card } from '@/components/desk/Card'
import { Chip } from '@/components/desk/Chip'
import { Skeleton } from '@/components/desk/Loading'
import { Progress } from '@/components/desk/Progress'
import { Problem } from '@/components/desk/States'
import { formatTime } from '@/lib/dates'
import { routes } from '@/lib/routes'
import { describeEventLines, localDateKey, type AgendaRow } from '../today-model'

export interface NowCardProps {
  status: WidgetStatus
  now: Date | null
  current: AgendaRow | null
  next: AgendaRow | null
  totalLessons: number
  tomorrowFirst: CalendarEventItem | null
  classrooms: ReadonlyMap<string, DashboardClassroom>
  onRetry: () => void
}

export function NowCard({
  status,
  now,
  current,
  next,
  totalLessons,
  tomorrowFirst,
  classrooms,
  onRetry,
}: NowCardProps) {
  const t = useTranslations('app')
  const locale = useLocale()

  if (status === 'loading' || !now) {
    return (
      <Card key="loading" as="section" className="yd-today-now" aria-label={t('states.loading')}>
        {/* Mirrors the loaded card (chips, class + two meta lines, three
            actions that wrap the same way). Each state has its own key, so the
            loaded card mounts fresh instead of moving the skeleton's nodes. */}
        <div className="yd-today-now-top">
          <Skeleton width={96} height={24} radius={999} />
          <Skeleton width={88} height={18} />
        </div>
        <div className="yd-today-now-main">
          <Skeleton width="48%" height={28} radius={10} />
          <Skeleton width="80%" height={18} />
          <Skeleton width="56%" height={18} />
        </div>
        <div className="yd-today-now-actions">
          <Skeleton width={132} height={44} radius={999} />
          <Skeleton width={164} height={44} radius={999} />
          <Skeleton width={124} height={44} radius={999} />
        </div>
      </Card>
    )
  }

  if (status === 'error') {
    return (
      <Card key="error" as="section" className="yd-today-now">
        <Problem
          title={t('today.timeline.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      </Card>
    )
  }

  const active = current ?? next
  if (!active) {
    const tomorrowLines = tomorrowFirst ? describeEventLines(tomorrowFirst, classrooms) : null
    const tomorrowTime = tomorrowFirst ? formatTime(new Date(tomorrowFirst.startsAt), locale) : null

    return (
      <Card key="rest" as="section" className="yd-today-now yd-today-now-rest">
        <div className="yd-today-now-rest-body">
          <h2 className="yd-today-now-rest-title">
            {totalLessons > 0 ? t('today.now.doneForDay') : t('today.now.noLessonsToday')}
          </h2>
          {tomorrowFirst && tomorrowTime ? (
            <p className="yd-today-now-meta">
              {tomorrowLines?.primary
                ? t('today.now.tomorrowStarts', { time: tomorrowTime, className: tomorrowLines.primary })
                : t('today.now.tomorrowStartsPlain', { time: tomorrowTime })}
            </p>
          ) : null}
        </div>
        <div className="yd-today-now-actions">
          <LinkButton href={routes.week()} tone="quiet" icon={<Calendar size={16} strokeWidth={1.75} aria-hidden="true" />}>
            {t('today.now.openWeek')}
          </LinkButton>
        </div>
      </Card>
    )
  }

  const { event, state, prep, progress, startsInMinutes } = active
  const todayKey = localDateKey(now)
  const lines = describeEventLines(event, classrooms)
  const timeRange = event.allDay
    ? t('today.now.allDay')
    : `${formatTime(new Date(event.startsAt), locale)} – ${formatTime(new Date(event.endsAt), locale)}`

  const metaParts = [lines.subject, lines.topic, event.location, timeRange].filter(
    (part): part is string => Boolean(part && part.trim().length > 0),
  )

  let primaryAction: { label: string; href: string; tone: 'assist' | 'primary' | 'quiet' }
  if (prep === 'none') {
    primaryAction = {
      label: t('today.now.prepare'),
      href: routes.create({
        kind: 'lesson',
        classroomId: event.classroomId ?? undefined,
        topic: lines.topic ?? undefined,
        event: event.id,
      }),
      tone: 'assist',
    }
  } else if (prep === 'draft' && event.lessonPlan) {
    primaryAction = {
      label: t('today.now.review'),
      href: routes.doc('lesson', event.lessonPlan.id),
      tone: 'primary',
    }
  } else if (prep === 'ready' && event.lessonPlan) {
    primaryAction = {
      label: t('today.now.openPlan'),
      href: routes.doc('lesson', event.lessonPlan.id),
      tone: 'primary',
    }
  } else {
    primaryAction = {
      label: t('today.now.openSlot'),
      href: routes.week({ date: todayKey, event: event.id }),
      tone: 'quiet',
    }
  }

  return (
    <Card key="lesson" as="section" className="yd-today-now" data-state={state}>
      <div className="yd-today-now-top">
        <div className="yd-today-now-chips">
          <Chip tone="sky">
            {state === 'now'
              ? t('today.now.badgeNow')
              : startsInMinutes !== null
                ? `${t('today.now.badgeNext')} · ${t('today.now.inMinutes', { minutes: startsInMinutes })}`
                : t('today.now.badgeNext')}
          </Chip>
          {prep === 'draft' ? (
            <Chip tone="amber" dot>
              {t('today.now.draftReady')}
            </Chip>
          ) : null}
        </div>
        <span className="yd-today-now-clock yd-num">{timeRange}</span>
      </div>

      <div className="yd-today-now-main">
        <h2 className="yd-today-now-class">{lines.primary}</h2>
        {metaParts.length > 0 ? <p className="yd-today-now-meta">{metaParts.join(' · ')}</p> : null}
      </div>

      {state === 'now' && progress !== null ? (
        <Progress value={progress} label={t('today.now.progressLabel')} className="yd-today-now-progress" />
      ) : null}

      <div className="yd-today-now-actions">
        <LinkButton
          href={primaryAction.href}
          prefetch={false}
          tone={primaryAction.tone}
          trailingIcon={
            primaryAction.tone === 'primary' ? (
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : undefined
          }
        >
          {primaryAction.label}
        </LinkButton>

        {event.classroomId ? (
          <>
            <LinkButton
              href={routes.classJournal(event.classroomId, { view: 'attendance', date: todayKey })}
              prefetch={false}
              tone="quiet"
              icon={<ClipboardCheck size={16} strokeWidth={1.75} aria-hidden="true" />}
            >
              {t('today.now.takeAttendance')}
            </LinkButton>
            <LinkButton
              href={routes.live({
                event: event.id,
                lesson: event.lessonPlan?.id,
                classroomId: event.classroomId,
              })}
              prefetch={false}
              tone="quiet"
              icon={<Radio size={16} strokeWidth={1.75} aria-hidden="true" />}
            >
              {t('today.now.startLive')}
            </LinkButton>
          </>
        ) : null}
      </div>
    </Card>
  )
}
