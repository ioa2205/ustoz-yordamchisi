'use client'

import { useRef } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import { useLocale, useTranslations } from 'next-intl'
import type { DashboardClassroom } from '@/components/dashboard/model'
import { Button, Card, Chip, Empty, IconButton, LinkButton } from '@/components/desk'
import { formatLongDate, formatTime } from '@/lib/dates'
import { routes } from '@/lib/routes'
import { describeEventLines, localDateKey, parseLocalDate, prepState } from '../week-model'

export interface DayListProps {
  date: string
  events: CalendarEventItem[]
  classrooms: ReadonlyMap<string, DashboardClassroom>
  onStepDay: (dir: -1 | 1) => void
  onSelectEvent: (event: CalendarEventItem) => void
  onAddForDay: (date: string) => void
}

export function DayList({
  date,
  events,
  classrooms,
  onStepDay,
  onSelectEvent,
  onAddForDay,
}: DayListProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const touchStartX = useRef<number | null>(null)

  const dayEvents = events
    .filter((event) => localDateKey(new Date(event.startsAt)) === date)
    .sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1
      return Date.parse(a.startsAt) - Date.parse(b.startsAt)
    })

  const d = parseLocalDate(date)
  const heading = Number.isNaN(d.getTime()) ? date : formatLongDate(d, locale)

  return (
    <section
      className="yd-day-wrap"
      aria-label={heading}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return
        const endX = e.changedTouches[0]?.clientX
        if (endX === undefined) return
        const diff = endX - touchStartX.current
        touchStartX.current = null
        if (Math.abs(diff) < 56) return
        onStepDay(diff < 0 ? 1 : -1)
      }}
    >
      <div className="yd-day-swipe-head">
        <IconButton
          tone="quiet"
          label={t('week.day.prevDay')}
          icon={<ChevronLeft size={18} strokeWidth={1.75} />}
          onClick={() => onStepDay(-1)}
        />
        <h2 className="yd-day-date-label">{heading}</h2>
        <IconButton
          tone="quiet"
          label={t('week.day.nextDay')}
          icon={<ChevronRight size={18} strokeWidth={1.75} />}
          onClick={() => onStepDay(1)}
        />
      </div>

      {dayEvents.length === 0 ? (
        <Card>
          <Empty
            title={t('week.day.emptyTitle')}
            body={t('week.day.emptyBody')}
            action={
              <Button
                tone="quiet"
                icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() => onAddForDay(date)}
              >
                {t('week.actions.addForDay')}
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="yd-day-list">
          {dayEvents.map((event) => {
            const lines = describeEventLines(event, classrooms)
            const prep = prepState(event)
            const start = new Date(event.startsAt)
            const end = new Date(event.endsAt)
            const timeRange = event.allDay
              ? t('week.grid.allDay')
              : `${formatTime(start, locale)} – ${formatTime(end, locale)}`
            const metaParts = [lines.subject, lines.topic, event.location].filter(
              (item): item is string => Boolean(item && item.trim().length > 0),
            )

            let badge = null
            let cta = null
            if (event.type === 'GOOGLE') {
              badge = (
                <Chip
                  icon={
                    <span className="yd-week-g" aria-hidden="true">
                      G
                    </span>
                  }
                >
                  {t('week.types.GOOGLE')}
                </Chip>
              )
            } else if (prep === 'ready' && event.lessonPlan) {
              badge = (
                <Chip tone="green" dot>
                  {t('week.prep.ready')}
                </Chip>
              )
              cta = (
                <LinkButton href={routes.doc('lesson', event.lessonPlan.id)} tone="quiet" size="sm">
                  {t('week.panel.openPlan')}
                </LinkButton>
              )
            } else if (prep === 'draft' && event.lessonPlan) {
              badge = (
                <Chip tone="amber" dot>
                  {t('week.prep.draft')}
                </Chip>
              )
              cta = (
                <LinkButton href={routes.doc('lesson', event.lessonPlan.id)} tone="quiet" size="sm">
                  {t('week.panel.review')}
                </LinkButton>
              )
            } else if (prep === 'none') {
              badge = <Chip dot>{t('week.prep.none')}</Chip>
              cta = (
                <LinkButton
                  href={routes.create({
                    kind: 'lesson',
                    ...(event.classroomId ? { classroomId: event.classroomId } : {}),
                    ...(lines.topic ? { topic: lines.topic } : {}),
                    ...(lines.subject ? { subject: lines.subject } : {}),
                    event: event.id,
                  })}
                  tone="assist"
                  size="sm"
                >
                  {t('week.panel.prepare')}
                </LinkButton>
              )
            } else if (event.type === 'PERSONAL') {
              badge = <Chip tone="green">{t('week.types.PERSONAL')}</Chip>
            } else {
              badge = <Chip>{t(`week.types.${event.type}`)}</Chip>
            }

            return (
              <li key={event.id} className="yd-day-card" data-type={event.type}>
                <div className="yd-day-card-time">
                  <span>{timeRange}</span>
                </div>
                <button
                  type="button"
                  className="yd-day-card-main"
                  onClick={() => onSelectEvent(event)}
                >
                  <span className="yd-day-card-title">{lines.primary}</span>
                  {metaParts.length > 0 ? (
                    <span className="yd-day-card-meta">{metaParts.join(' · ')}</span>
                  ) : null}
                </button>
                <div className="yd-day-card-actions">
                  {badge}
                  {cta}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
