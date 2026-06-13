'use client'

import { useCallback, useRef, useState } from 'react'
import type { CalendarEventItem } from '@app/types'
import { cn } from '@app/ui'
import { formatHour, formatTime, isSameDay, minutesSinceMidnight } from './date-utils'
import { eventClass, groupEventsByDay, dayKey } from './event-style'

const HOUR_HEIGHT = 48 // px per hour
const DAY_MINUTES = 24 * 60
const SNAP = 15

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
 * Time-grid for week (7 columns) and day (1 column) views. Drag an event body
 * to move it in time, or its bottom handle to resize — both snap to 15 minutes
 * and commit a PATCH on release.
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
  const byDay = groupEventsByDay(events)
  const today = new Date()
  const dragRef = useRef<DragState | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)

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

  return (
    <div className="flex h-full flex-col">
      {/* Day headers */}
      <div className="grid border-b border-border" style={{ gridTemplateColumns: `3rem repeat(${days.length}, 1fr)` }}>
        <div />
        {days.map((day) => (
          <div key={day.toISOString()} className="py-2 text-center text-xs">
            <div className="font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground">
              {day.toLocaleDateString(undefined, { weekday: 'short' })}
            </div>
            <div
              className={cn(
                'mx-auto mt-0.5 inline-flex size-6 items-center justify-center rounded-full tabular-nums',
                isSameDay(day, today) && 'bg-accent-600 font-semibold text-accent-foreground',
              )}
            >
              {day.getDate()}
            </div>
          </div>
        ))}
      </div>

      {/* Scrollable grid */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid" style={{ gridTemplateColumns: `3rem repeat(${days.length}, 1fr)` }}>
          {/* Hour labels */}
          <div className="relative" style={{ height: HOUR_HEIGHT * 24 }}>
            {Array.from({ length: 24 }, (_, h) => (
              <div
                key={h}
                className="absolute right-1 -translate-y-1/2 text-[10px] text-muted-foreground"
                style={{ top: h * HOUR_HEIGHT }}
              >
                {h === 0 ? '' : formatHour(h)}
              </div>
            ))}
          </div>

          {/* Day columns */}
          {days.map((day) => {
            const dayEvents = byDay.get(dayKey(day)) ?? []
            return (
              <div
                key={day.toISOString()}
                className="relative border-l border-border"
                style={{ height: HOUR_HEIGHT * 24 }}
                onClick={(e) => {
                  const offsetY = e.nativeEvent.offsetY
                  const hour = Math.max(0, Math.min(23, Math.floor(offsetY / HOUR_HEIGHT)))
                  const slot = new Date(day)
                  slot.setHours(hour, 0, 0, 0)
                  onSelectSlot(slot)
                }}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <div key={h} className="border-b border-border/50" style={{ height: HOUR_HEIGHT }} />
                ))}
                {dayEvents.map((event) => {
                  const start = new Date(event.startsAt)
                  const end = new Date(event.endsAt)
                  const isDragged = drag?.event.id === event.id
                  const moveOffset = isDragged && drag?.mode === 'move' ? drag.deltaMin : 0
                  const resizeOffset = isDragged && drag?.mode === 'resize' ? drag.deltaMin : 0
                  const topMin = minutesSinceMidnight(start) + moveOffset
                  const durationMin = Math.max(
                    SNAP,
                    (end.getTime() - start.getTime()) / 60000 + resizeOffset,
                  )
                  const top = (topMin / DAY_MINUTES) * (HOUR_HEIGHT * 24)
                  const height = (durationMin / DAY_MINUTES) * (HOUR_HEIGHT * 24)
                  return (
                    <div
                      key={event.id}
                      data-testid={`cal-event-${event.id}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (!isDragged) onSelectEvent(event)
                      }}
                      onPointerDown={(e) => beginDrag('move', event, e)}
                      className={cn(
                        'absolute inset-x-1 overflow-hidden rounded-md border-l-[3px] px-1.5 py-0.5 text-[11px] shadow-soft',
                        event.type !== 'GOOGLE' && 'cursor-grab active:cursor-grabbing',
                        eventClass(event),
                      )}
                      style={{ top, height: Math.max(height, 16) }}
                    >
                      <div className="truncate font-medium">{event.title}</div>
                      <div className="truncate opacity-70">{formatTime(start)}</div>
                      {event.type !== 'GOOGLE' ? (
                        <div
                          onPointerDown={(e) => beginDrag('resize', event, e)}
                          className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize"
                          aria-label="Resize event"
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
