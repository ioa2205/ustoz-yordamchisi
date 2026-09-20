'use client'

import { useRef } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { CalendarEventItem } from '@app/types'
import { buildMonthMatrix, formatTime, isSameDay, isSameMonth } from './date-utils'
import { dayKey, eventTone, groupEventsByDay } from './event-style'

/**
 * The month as gapped day tiles (no grid lines). Click a day to choose it;
 * drag an event onto another day to move it there (its time of day kept).
 */
export function MonthView({
  anchor,
  events,
  selectedDay,
  onSelectDay,
  onSelectEvent,
  onMoveEvent,
}: {
  anchor: Date
  events: CalendarEventItem[]
  selectedDay: Date
  onSelectDay: (date: Date) => void
  onSelectEvent: (event: CalendarEventItem) => void
  onMoveEvent: (event: CalendarEventItem, targetDay: Date) => void
}) {
  const t = useTranslations('calendar')
  const locale = useLocale()
  const weekdays = t.raw('weekdaysShort') as string[]
  const weeks = buildMonthMatrix(anchor)
  const byDay = groupEventsByDay(events)
  const dragged = useRef<CalendarEventItem | null>(null)
  const today = new Date()

  return (
    <div className="ua-month">
      <div className="ua-month-head" aria-hidden="true">
        {weekdays.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className="ua-month-grid">
        {weeks.flat().map((day) => {
          const key = dayKey(day)
          const dayEvents = byDay.get(key) ?? []
          return (
            <div
              key={key}
              data-testid={`cal-day-${key}`}
              className="ua-mday"
              data-outside={isSameMonth(day, anchor) ? undefined : ''}
              data-today={isSameDay(day, today) ? '' : undefined}
              data-selected={isSameDay(day, selectedDay) ? '' : undefined}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault()
                if (dragged.current) {
                  onMoveEvent(dragged.current, day)
                  dragged.current = null
                }
              }}
              onClick={() => onSelectDay(day)}
            >
              <span className="ua-mday-no">{day.getDate()}</span>
              <div className="ua-mday-events">
                {dayEvents.slice(0, 3).map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    data-testid={`cal-event-${event.id}`}
                    className="ua-ev ua-ev-chip"
                    data-tone={eventTone(event)}
                    draggable={event.type !== 'GOOGLE'}
                    onDragStart={() => {
                      dragged.current = event
                    }}
                    onClick={(click) => {
                      click.stopPropagation()
                      onSelectEvent(event)
                    }}
                    title={event.title}
                  >
                    {!event.allDay ? <small>{formatTime(new Date(event.startsAt), locale)}</small> : null}
                    <span>{event.title}</span>
                  </button>
                ))}
                {dayEvents.length > 3 ? <span className="ua-mday-more">{t('more', { count: dayEvents.length - 3 })}</span> : null}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
