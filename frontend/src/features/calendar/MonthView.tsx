'use client'

import { useRef } from 'react'
import type { CalendarEventItem } from '@app/types'
import { cn } from '@app/ui'
import { buildMonthMatrix, formatTime, isSameDay, isSameMonth } from './date-utils'
import { dayKey, eventClass, groupEventsByDay } from './event-style'

// Monday-first, localized short weekday labels (fixed reference week: 2024-01-01
// is a Monday). Computed once at import — no clock dependency.
const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  new Date(2024, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'short' }),
)

/**
 * Month grid with native HTML5 drag-and-drop: drag an event chip onto another
 * day to move it (preserving time-of-day). Click a day to create, click a chip
 * to edit.
 */
export function MonthView({
  anchor,
  events,
  onSelectSlot,
  onSelectEvent,
  onMoveEvent,
}: {
  anchor: Date
  events: CalendarEventItem[]
  onSelectSlot: (date: Date) => void
  onSelectEvent: (event: CalendarEventItem) => void
  onMoveEvent: (event: CalendarEventItem, targetDay: Date) => void
}) {
  const weeks = buildMonthMatrix(anchor)
  const byDay = groupEventsByDay(events)
  const dragged = useRef<CalendarEventItem | null>(null)
  const today = new Date()

  return (
    <div className="flex h-full flex-col">
      <div className="grid grid-cols-7 border-b border-border text-center font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-7 grid-rows-6">
        {weeks.flat().map((day) => {
          const key = dayKey(day)
          const dayEvents = byDay.get(key) ?? []
          const outside = !isSameMonth(day, anchor)
          const isToday = isSameDay(day, today)
          return (
            <div
              key={key}
              data-testid={`cal-day-${key}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (dragged.current) {
                  onMoveEvent(dragged.current, day)
                  dragged.current = null
                }
              }}
              onClick={() => onSelectSlot(day)}
              className={cn(
                'group min-h-0 cursor-pointer border-b border-r border-border p-1 text-left transition-colors hover:bg-secondary/60',
                outside && 'bg-surface-sunken/40 text-muted-foreground',
              )}
            >
              <div
                className={cn(
                  'mb-1 inline-flex size-6 items-center justify-center rounded-full text-xs tabular-nums',
                  isToday && 'bg-accent-600 font-semibold text-accent-foreground',
                )}
              >
                {day.getDate()}
              </div>
              <div className="space-y-1">
                {dayEvents.slice(0, 3).map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    data-testid={`cal-event-${event.id}`}
                    draggable={event.type !== 'GOOGLE'}
                    onDragStart={() => {
                      dragged.current = event
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelectEvent(event)
                    }}
                    className={cn(
                      'flex w-full items-center gap-1 truncate rounded-[5px] border-l-[3px] px-1.5 py-0.5 text-left text-[11px] leading-tight transition-opacity hover:opacity-80',
                      eventClass(event),
                    )}
                    title={event.title}
                  >
                    {!event.allDay ? (
                      <span className="shrink-0 font-mono text-[10px] tabular-nums opacity-70">
                        {formatTime(new Date(event.startsAt))}
                      </span>
                    ) : null}
                    <span className="truncate">{event.title}</span>
                  </button>
                ))}
                {dayEvents.length > 3 ? (
                  <p className="px-1 text-[10px] text-muted-foreground">+{dayEvents.length - 3}</p>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
