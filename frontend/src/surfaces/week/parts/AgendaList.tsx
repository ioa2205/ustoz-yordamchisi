'use client'

import { useMemo } from 'react'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import { useLocale, useTranslations } from 'next-intl'
import type { DashboardClassroom } from '@/components/dashboard/model'
import { Button, Card, Chip, Empty } from '@/components/desk'
import { formatLongDate, formatTime } from '@/lib/dates'
import { describeEventLines, localDateKey, parseLocalDate, prepState } from '../week-model'

export interface AgendaListProps {
  events: CalendarEventItem[]
  classrooms: ReadonlyMap<string, DashboardClassroom>
  onSelectEvent: (event: CalendarEventItem) => void
  onOpenSetup: () => void
}

export function AgendaList({
  events,
  classrooms,
  onSelectEvent,
  onOpenSetup,
}: AgendaListProps) {
  const t = useTranslations('app')
  const locale = useLocale()

  const groups = useMemo(() => {
    const sorted = [...events].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    const byDate = new Map<string, CalendarEventItem[]>()
    for (const event of sorted) {
      const key = localDateKey(new Date(event.startsAt))
      const bucket = byDate.get(key)
      if (bucket) bucket.push(event)
      else byDate.set(key, [event])
    }
    return Array.from(byDate.entries())
  }, [events])

  if (groups.length === 0) {
    return (
      <Card>
        <Empty
          title={t('week.list.emptyTitle')}
          body={t('week.list.emptyBody')}
          action={
            <Button tone="quiet" onClick={onOpenSetup}>
              {t('week.actions.setupTimetable')}
            </Button>
          }
        />
      </Card>
    )
  }

  return (
    <section className="yd-agenda" aria-label={t('week.views.list')}>
      {groups.map(([day, list]) => {
        const heading = formatLongDate(parseLocalDate(day), locale)
        return (
          <div key={day} className="yd-agenda-group">
            <h2 className="yd-agenda-date">{heading}</h2>
            <ul className="yd-agenda-rows">
              {list.map((event) => {
                const lines = describeEventLines(event, classrooms)
                const prep = prepState(event)
                const time = event.allDay
                  ? t('week.grid.allDay')
                  : `${formatTime(new Date(event.startsAt), locale)}–${formatTime(new Date(event.endsAt), locale)}`
                const metaParts = [lines.subject, lines.topic, event.location].filter(
                  (item): item is string => Boolean(item && item.trim().length > 0),
                )

                let badge = null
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
                } else if (prep === 'ready') {
                  badge = (
                    <Chip tone="green" dot>
                      {t('week.prep.ready')}
                    </Chip>
                  )
                } else if (prep === 'draft') {
                  badge = (
                    <Chip tone="amber" dot>
                      {t('week.prep.draft')}
                    </Chip>
                  )
                } else if (prep === 'none') {
                  badge = <Chip dot>{t('week.prep.none')}</Chip>
                } else if (event.type === 'PERSONAL') {
                  badge = <Chip tone="green">{t('week.types.PERSONAL')}</Chip>
                } else {
                  badge = <Chip>{t(`week.types.${event.type}`)}</Chip>
                }

                return (
                  <li key={event.id}>
                    <button
                      type="button"
                      className="yd-agenda-row"
                      onClick={() => onSelectEvent(event)}
                    >
                      <span className="yd-agenda-time">{time}</span>
                      <span className="yd-agenda-body">
                        <span className="yd-agenda-title">{lines.primary}</span>
                        {metaParts.length > 0 ? (
                          <span className="yd-agenda-meta">{metaParts.join(' · ')}</span>
                        ) : null}
                      </span>
                      {badge}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </section>
  )
}
