'use client'

import { useLocale, useTranslations } from 'next-intl'
import { CalendarPlus, MapPin } from 'lucide-react'
import type { CalendarEventItem } from '@app/types'
import { Button, Empty, LoadingRows } from '@/components/ua'
import { formatDayMonth, formatWeekday } from '@/lib/dates'
import { formatTime, isSameDay } from './date-utils'
import { categoryFor, groupEventsByDay } from './event-style'

/**
 * Everything in the period as a list, grouped by day under solid sticky
 * headings: the phone's default, and a calm read on a desk too.
 */
export function AgendaView({
  events,
  onSelectEvent,
  onCreate,
  isLoading = false,
}: {
  events: CalendarEventItem[]
  onSelectEvent: (event: CalendarEventItem) => void
  onCreate: () => void
  isLoading?: boolean
}) {
  const t = useTranslations('calendar')
  const locale = useLocale()
  const byDay = groupEventsByDay(events)
  const dayKeys = [...byDay.keys()].sort()
  const today = new Date()

  if (isLoading && dayKeys.length === 0) return <LoadingRows rows={5} label={t('title')} />

  if (dayKeys.length === 0) {
    return (
      <Empty
        icon={<CalendarPlus size={22} />}
        title={t('noEvents')}
        body={t('noEventsBody')}
        action={
          <Button tone="primary" icon={<CalendarPlus size={18} aria-hidden="true" />} onClick={onCreate}>
            {t('addEventLong')}
          </Button>
        }
      />
    )
  }

  return (
    <div className="ua-cal-list">
      {dayKeys.map((key) => {
        const dayEvents = byDay.get(key) ?? []
        const date = new Date(`${key}T00:00:00`)
        const isToday = isSameDay(date, today)
        const weekday = formatWeekday(date, locale)
        return (
          <section key={key} aria-label={`${formatDayMonth(date, locale)}, ${weekday}`}>
            <h3 className="ua-cal-day" data-today={isToday ? '' : undefined}>
              <b>{formatDayMonth(date, locale)}</b>
              <span>{isToday ? t('today') : weekday}</span>
            </h3>
            <ul>
              {dayEvents.map((event) => {
                const category = categoryFor(event.type)
                return (
                  <li key={event.id}>
                    <button
                      type="button"
                      data-testid={`cal-event-${event.id}`}
                      className="ua-cal-item"
                      onClick={() => onSelectEvent(event)}
                    >
                      <span className="ua-cal-time">
                        {event.allDay ? (
                          <small>{t('allDay')}</small>
                        ) : (
                          <>
                            <b>{formatTime(new Date(event.startsAt), locale)}</b>
                            <small>{formatTime(new Date(event.endsAt), locale)}</small>
                          </>
                        )}
                      </span>
                      <span className="ua-cal-bar" data-tone={category.tone} aria-hidden="true" />
                      <span className="ua-cal-what">
                        <b>{event.title}</b>
                        <small>
                          {t(`type.${category.labelKey}`)}
                          {event.location ? (
                            <>
                              {' • '}
                              <MapPin size={13} aria-hidden="true" /> {event.location}
                            </>
                          ) : null}
                        </small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
