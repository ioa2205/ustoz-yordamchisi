'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { CalendarPlus, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import type { CalendarEventItem } from '@app/types'
import { Button, cn } from '@app/ui'
import { useCalendarEvents, useUpdateCalendarEvent } from './hooks'
import { MonthView } from './MonthView'
import { TimeGridView } from './TimeGridView'
import { EventDialog } from './EventDialog'
import {
  buildWeekDays,
  formatDayTitle,
  formatMonthTitle,
  moveEventToDay,
  rangeForView,
  resizeEventEnd,
  shiftEventByMinutes,
  startOfDay,
  startOfWeek,
  stepAnchor,
  type CalendarView,
} from './date-utils'

const VIEWS: CalendarView[] = ['month', 'week', 'day']

export function CalendarBoard({ initialView = 'month' }: { initialView?: CalendarView }) {
  const t = useTranslations('calendar')
  const router = useRouter()
  const [view, setView] = useState<CalendarView>(initialView)
  const [anchor, setAnchor] = useState<Date>(() => new Date())
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selected, setSelected] = useState<CalendarEventItem | null>(null)
  const [defaultStart, setDefaultStart] = useState<Date | null>(null)

  const { from, to } = rangeForView(view, anchor)
  const eventsQuery = useCalendarEvents({ from: from.toISOString(), to: to.toISOString() })
  const events = eventsQuery.data?.items ?? []
  const update = useUpdateCalendarEvent()

  const openCreate = (date: Date) => {
    setSelected(null)
    setDefaultStart(date)
    setDialogOpen(true)
  }
  const openEdit = (event: CalendarEventItem) => {
    setSelected(event)
    setDefaultStart(null)
    setDialogOpen(true)
  }
  const moveToDay = (event: CalendarEventItem, day: Date) =>
    update.mutate({ id: event.id, patch: moveEventToDay(event, day) })
  const moveByMinutes = (event: CalendarEventItem, deltaMinutes: number) =>
    update.mutate({ id: event.id, patch: shiftEventByMinutes(event, deltaMinutes) })
  const resize = (event: CalendarEventItem, deltaMinutes: number) =>
    update.mutate({ id: event.id, patch: resizeEventEnd(event, deltaMinutes) })

  const title =
    view === 'month'
      ? formatMonthTitle(anchor)
      : view === 'day'
        ? formatDayTitle(anchor)
        : weekTitle(anchor)

  return (
    <div className="flex h-[calc(100vh-9rem)] flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-page-x py-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setAnchor(new Date())}>
            {t('today')}
          </Button>
          <Button variant="ghost" size="icon" aria-label="Previous" onClick={() => setAnchor((a) => stepAnchor(view, a, -1))}>
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Next" onClick={() => setAnchor((a) => stepAnchor(view, a, 1))}>
            <ChevronRight className="size-4" />
          </Button>
          <h2 className="ml-1 text-sm font-semibold">{title}</h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-md border">
            {VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cn(
                  'px-3 py-1.5 text-xs capitalize',
                  view === v ? 'bg-accent-600 text-white' : 'hover:bg-muted',
                )}
              >
                {t(v)}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => router.push('/settings/integrations/google-calendar')}>
            <RefreshCw className="mr-1 size-4" />
            <span className="hidden sm:inline">{t('syncGoogle')}</span>
          </Button>
          <Button size="sm" onClick={() => openCreate(defaultCreateDate(view, anchor))}>
            <CalendarPlus className="mr-1 size-4" />
            {t('addEvent')}
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {view === 'month' ? (
          <MonthView
            anchor={anchor}
            events={events}
            onSelectSlot={openCreate}
            onSelectEvent={openEdit}
            onMoveEvent={moveToDay}
          />
        ) : (
          <TimeGridView
            days={view === 'day' ? [startOfDay(anchor)] : buildWeekDays(anchor)}
            events={events}
            onSelectSlot={openCreate}
            onSelectEvent={openEdit}
            onMoveEvent={moveByMinutes}
            onResizeEvent={resize}
          />
        )}
      </div>

      <EventDialog open={dialogOpen} onOpenChange={setDialogOpen} event={selected} defaultStart={defaultStart} />
    </div>
  )
}

function weekTitle(anchor: Date): string {
  const start = startOfWeek(anchor)
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  const sameMonth = start.getMonth() === end.getMonth()
  const startStr = start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const endStr = end.toLocaleDateString(undefined, sameMonth ? { day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' })
  return `${startStr} – ${endStr}`
}

function defaultCreateDate(view: CalendarView, anchor: Date): Date {
  const base = view === 'month' ? new Date() : new Date(anchor)
  base.setHours(9, 0, 0, 0)
  return base
}
