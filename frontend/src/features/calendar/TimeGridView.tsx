'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { CalendarEventItem } from '@app/types'
import { formatWeekday } from '@/lib/dates'
import { formatHour, formatTime, isSameDay, minutesSinceMidnight } from './date-utils'
import { dayKey, eventTone, groupEventsByDay } from './event-style'

const HOUR_HEIGHT = 56 // px per hour
const DAY_MINUTES = 24 * 60
const SNAP = 15
const FIRST_HOUR = 7 // the school day starts in view

function snap(min: number): number {
  return Math.round(min / SNAP) * SNAP
}

interface DragState {
  mode: 'move' | 'resize'
  event: CalendarEventItem
  startY: number
  deltaMin: number
}

/**
 * Week (seven columns) or day (one): faint hour guides, today's column
 * tinted with a line at the current time. Drag an event to move it, or its
 * lower edge to change when it ends; both snap to 15 minutes and save on
 * release. All-day entries sit in a strip above the hours.
 */
export function TimeGridView({
  days,
  events,
  onSelectSlot,
  onSelectEvent,
  onMoveEvent,
  onResizeEvent,
}: {
  days: Date[]
  events: CalendarEventItem[]
  onSelectSlot: (date: Date) => void
  onSelectEvent: (event: CalendarEventItem) => void
  onMoveEvent: (event: CalendarEventItem, deltaMinutes: number) => void
  onResizeEvent: (event: CalendarEventItem, deltaMinutes: number) => void
}) {
  const t = useTranslations('calendar')
  const locale = useLocale()
  const timed = events.filter((event) => !event.allDay)
  const allDay = events.filter((event) => event.allDay)
  const byDay = groupEventsByDay(timed)
  const allDayByDay = groupEventsByDay(allDay)
  const today = new Date()
  const dragRef = useRef<DragState | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [nowMin, setNowMin] = useState(() => minutesSinceMidnight(new Date()))

  // Open at the start of the school day, not at midnight.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = FIRST_HOUR * HOUR_HEIGHT
  }, [])
  // Keep the "now" line honest while the page stays open.
  useEffect(() => {
    const id = window.setInterval(() => setNowMin(minutesSinceMidnight(new Date())), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const onPointerMove = useCallback((e: PointerEvent) => {
    const state = dragRef.current
    if (!state) return
    const deltaMin = snap(((e.clientY - state.startY) / HOUR_HEIGHT) * 60)
    dragRef.current = { ...state, deltaMin }
    setDrag({ ...state, deltaMin })
  }, [])

  const onPointerUp = useCallback(() => {
    const state = dragRef.current
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    dragRef.current = null
    setDrag(null)
    if (!state || state.deltaMin === 0) return
    if (state.mode === 'move') onMoveEvent(state.event, state.deltaMin)
    else onResizeEvent(state.event, state.deltaMin)
  }, [onMoveEvent, onResizeEvent, onPointerMove])

  const beginDrag = (mode: 'move' | 'resize', event: CalendarEventItem, e: React.PointerEvent) => {
    if (event.type === 'GOOGLE') return
    e.stopPropagation()
    dragRef.current = { mode, event, startY: e.clientY, deltaMin: 0 }
    setDrag(dragRef.current)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }

  const columns = `56px repeat(${days.length}, minmax(0, 1fr))`
  const hasAllDay = allDay.length > 0

  return (
    <div className="ua-tgrid">
      <div className="ua-tgrid-head" style={{ gridTemplateColumns: columns }}>
        <span />
        {days.map((day) => (
          <div key={day.toISOString()} className="ua-tgrid-day" data-today={isSameDay(day, today) ? '' : undefined}>
            <b>{day.getDate()}</b>
            <small>{formatWeekday(day, locale)}</small>
          </div>
        ))}
      </div>

      {hasAllDay ? (
        <div className="ua-tgrid-allday" style={{ gridTemplateColumns: columns }}>
          <span className="ua-tgrid-label">{t('allDay')}</span>
          {days.map((day) => (
            <div key={day.toISOString()} data-today={isSameDay(day, today) ? '' : undefined}>
              {(allDayByDay.get(dayKey(day)) ?? []).map((event) => (
                <button
                  key={event.id}
                  type="button"
                  className="ua-ev ua-ev-chip"
                  data-tone={eventTone(event)}
                  onClick={() => onSelectEvent(event)}
                  title={event.title}
                >
                  <span>{event.title}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}

      <div ref={scrollRef} className="ua-tgrid-scroll">
        <div className="ua-tgrid-body" style={{ gridTemplateColumns: columns, height: HOUR_HEIGHT * 24 }}>
          <div className="ua-tgrid-hours">
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} style={{ top: h * HOUR_HEIGHT }}>
                {h === 0 ? '' : formatHour(h)}
              </span>
            ))}
          </div>

          {days.map((day) => {
            const dayEvents = byDay.get(dayKey(day)) ?? []
            const isToday = isSameDay(day, today)
            return (
              <div
                key={day.toISOString()}
                className="ua-tgrid-col"
                data-today={isToday ? '' : undefined}
                style={{ backgroundSize: `100% ${HOUR_HEIGHT}px` }}
                onClick={(e) => {
                  const offsetY = e.nativeEvent.offsetY
                  const hour = Math.max(0, Math.min(23, Math.floor(offsetY / HOUR_HEIGHT)))
                  const slot = new Date(day)
                  slot.setHours(hour, 0, 0, 0)
                  onSelectSlot(slot)
                }}
              >
                {isToday ? (
                  <span className="ua-now" style={{ top: (nowMin / DAY_MINUTES) * HOUR_HEIGHT * 24 }} aria-hidden="true" />
                ) : null}
                {dayEvents.map((event) => {
                  const start = new Date(event.startsAt)
                  const end = new Date(event.endsAt)
                  const isDragged = drag?.event.id === event.id
                  const moveOffset = isDragged && drag?.mode === 'move' ? drag.deltaMin : 0
                  const resizeOffset = isDragged && drag?.mode === 'resize' ? drag.deltaMin : 0
                  const topMin = minutesSinceMidnight(start) + moveOffset
                  const durationMin = Math.max(SNAP, (end.getTime() - start.getTime()) / 60000 + resizeOffset)
                  const top = (topMin / DAY_MINUTES) * (HOUR_HEIGHT * 24)
                  const height = (durationMin / DAY_MINUTES) * (HOUR_HEIGHT * 24)
                  return (
                    <div
                      key={event.id}
                      data-testid={`cal-event-${event.id}`}
                      className="ua-ev ua-ev-block"
                      data-tone={eventTone(event)}
                      data-dragging={isDragged ? '' : undefined}
                      data-readonly={event.type === 'GOOGLE' ? '' : undefined}
                      role="button"
                      tabIndex={0}
                      aria-label={`${formatTime(start, locale)}–${formatTime(end, locale)} ${event.title}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (!isDragged) onSelectEvent(event)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onSelectEvent(event)
                        }
                      }}
                      onPointerDown={(e) => beginDrag('move', event, e)}
                      style={{ top, height: Math.max(height, 22) }}
                    >
                      <small>
                        {formatTime(start, locale)}–{formatTime(end, locale)}
                      </small>
                      <span>{event.title}</span>
                      {event.type !== 'GOOGLE' ? (
                        <div
                          className="ua-ev-resize"
                          onPointerDown={(e) => beginDrag('resize', event, e)}
                          aria-label={t('resize')}
                        />
                      ) : null}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
