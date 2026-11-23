'use client'

import { useMemo } from 'react'
import {
  DndContext,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import { useLocale, useTranslations } from 'next-intl'
import type { DashboardClassroom } from '@/components/dashboard/model'
import { formatWeekday } from '@/lib/dates'
import {
  describeEventLines,
  layoutDay,
  localDateKey,
  nowLine,
  parseLocalDate,
  snapMinutes,
  timeAxis,
  type Placed,
} from '../week-model'
import { SlotCard } from './SlotCard'

const MINUTE_HEIGHT = 1.0 // 60px per hour

export interface WeekGridProps {
  days: string[]
  events: CalendarEventItem[]
  now: Date | null
  classrooms: ReadonlyMap<string, DashboardClassroom>
  isPhone: boolean
  onSelectDay: (date: string) => void
  onSelectEvent: (event: CalendarEventItem) => void
  onQuickCreate: (date: string, hour: number) => void
  onMoveEvent: (event: CalendarEventItem, targetDate: string, startMinutes: number) => void
}

function DayColumn({
  day,
  isToday,
  hours,
  axisStart,
  totalHeight,
  placedEvents,
  nowPct,
  classrooms,
  draggable,
  onSelectEvent,
  onQuickCreate,
}: {
  day: string
  isToday: boolean
  hours: number[]
  axisStart: number
  totalHeight: number
  placedEvents: Placed[]
  nowPct: number | null
  classrooms: ReadonlyMap<string, DashboardClassroom>
  draggable: boolean
  onSelectEvent: (event: CalendarEventItem) => void
  onQuickCreate: (date: string, hour: number) => void
}) {
  const t = useTranslations('app')
  const { setNodeRef, isOver } = useDroppable({ id: day })

  return (
    <div
      ref={setNodeRef}
      className="yd-week-daycol"
      data-today={isToday ? '' : undefined}
      data-over={isOver ? '' : undefined}
      style={{ height: totalHeight }}
    >
      {hours.map((hour, index) => {
        const label = `${String(hour).padStart(2, '0')}:00`
        return (
          <button
            key={hour}
            type="button"
            className="yd-week-hour-band"
            data-even={index % 2 === 1 ? '' : undefined}
            style={{ height: 60 * MINUTE_HEIGHT }}
            aria-label={t('week.grid.hourSlot', { day, hour: label })}
            onClick={() => onQuickCreate(day, hour)}
          />
        )
      })}

      {isToday && nowPct !== null ? (
        <span
          className="yd-week-now"
          style={{ top: `${nowPct}%` }}
          aria-hidden="true"
        />
      ) : null}

      {placedEvents.map((placed) => (
        <SlotCard
          key={placed.event.id}
          placed={placed}
          axisStart={axisStart}
          minuteHeight={MINUTE_HEIGHT}
          classrooms={classrooms}
          draggable={draggable}
          onSelect={(item) => onSelectEvent(item.event)}
        />
      ))}
    </div>
  )
}

export function WeekGrid({
  days,
  events,
  now,
  classrooms,
  isPhone,
  onSelectDay,
  onSelectEvent,
  onQuickCreate,
  onMoveEvent,
}: WeekGridProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const todayKey = now ? localDateKey(now) : null

  const axis = useMemo(() => timeAxis(events), [events])
  const hours = useMemo(() => {
    const out: number[] = []
    for (let m = axis.start; m < axis.end; m += 60) out.push(Math.floor(m / 60))
    return out
  }, [axis.start, axis.end])

  const byDay = useMemo(() => {
    const timed = new Map<string, CalendarEventItem[]>()
    const allDay = new Map<string, CalendarEventItem[]>()
    for (const day of days) {
      timed.set(day, [])
      allDay.set(day, [])
    }
    for (const event of events) {
      const key = localDateKey(new Date(event.startsAt))
      const bucket = event.allDay ? allDay.get(key) : timed.get(key)
      if (bucket) bucket.push(event)
    }
    return { timed, allDay }
  }, [days, events])

  const hasAllDay = useMemo(
    () => days.some((day) => (byDay.allDay.get(day)?.length ?? 0) > 0),
    [byDay.allDay, days],
  )

  const totalHeight = (axis.end - axis.start) * MINUTE_HEIGHT
  const nowPct = nowLine(now, axis)
  const columnsTemplate = `52px repeat(${days.length}, minmax(0, 1fr))`

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  )

  function handleDragEnd(dragEnd: DragEndEvent) {
    if (isPhone) return
    const targetDay = typeof dragEnd.over?.id === 'string' ? dragEnd.over.id : null
    const data = dragEnd.active.data.current as
      | { event: CalendarEventItem; startMin: number }
      | undefined
    if (!targetDay || !data) return
    const deltaMinutes = dragEnd.delta.y / MINUTE_HEIGHT
    const newStartMin = snapMinutes(data.startMin + deltaMinutes, 5)
    const oldDay = localDateKey(new Date(data.event.startsAt))
    if (targetDay === oldDay && newStartMin === data.startMin) return
    onMoveEvent(data.event, targetDay, newStartMin)
  }

  return (
    <section className="yd-week-card" aria-label={t('week.title')}>
      <div className="yd-week-scroll">
        <div className="yd-week-grid-inner">
          <div className="yd-week-grid-head" style={{ gridTemplateColumns: columnsTemplate }}>
            <span />
            {days.map((day) => {
              const d = parseLocalDate(day)
              const weekday = formatWeekday(d, locale)
              const shortWeekday = weekday.slice(0, 3)
              const isToday = day === todayKey
              return (
                <button
                  key={day}
                  type="button"
                  className="yd-week-colhead"
                  data-today={isToday ? '' : undefined}
                  onClick={() => onSelectDay(day)}
                >
                  <span>{shortWeekday}</span>
                  <strong>{d.getDate()}</strong>
                </button>
              )
            })}
          </div>

          {hasAllDay ? (
            <div className="yd-week-allday" style={{ gridTemplateColumns: columnsTemplate }}>
              <span className="yd-week-allday-label">{t('week.grid.allDay')}</span>
              {days.map((day) => (
                <div key={day} className="yd-week-allday-cell">
                  {(byDay.allDay.get(day) ?? []).map((event) => {
                    const lines = describeEventLines(event, classrooms)
                    return (
                      <button
                        key={event.id}
                        type="button"
                        className="yd-week-allday-pill"
                        data-type={event.type}
                        onClick={() => onSelectEvent(event)}
                      >
                        {event.type === 'GOOGLE' ? (
                          <span className="yd-week-g" aria-hidden="true">
                            G
                          </span>
                        ) : null}
                        <span>{lines.primary}</span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          ) : null}

          <DndContext id="yd-week-dnd" sensors={sensors} onDragEnd={handleDragEnd}>
            <div className="yd-week-body" style={{ gridTemplateColumns: columnsTemplate }}>
              <div className="yd-week-hours" style={{ height: totalHeight }} aria-hidden="true">
                {hours.map((hour, index) => (
                  <span
                    key={hour}
                    className="yd-week-hour-label"
                    style={{ top: index * 60 * MINUTE_HEIGHT + (index === 0 ? 10 : 0) }}
                  >
                    {`${String(hour).padStart(2, '0')}:00`}
                  </span>
                ))}
              </div>

              {days.map((day) => (
                <DayColumn
                  key={day}
                  day={day}
                  isToday={day === todayKey}
                  hours={hours}
                  axisStart={axis.start}
                  totalHeight={totalHeight}
                  placedEvents={layoutDay(byDay.timed.get(day) ?? [])}
                  nowPct={nowPct}
                  classrooms={classrooms}
                  draggable={!isPhone}
                  onSelectEvent={onSelectEvent}
                  onQuickCreate={onQuickCreate}
                />
              ))}
            </div>
          </DndContext>
        </div>
      </div>
    </section>
  )
}
