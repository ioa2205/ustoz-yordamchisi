'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Link2, Loader2, Plus } from 'lucide-react'
import type { CalendarEventItem } from '@app/types'
import { Button, PageHead, Problem, Segmented } from '@/components/ua'
import { daysFromToday, formatDayMonth, formatTime as clock } from '@/lib/dates'
import { useGoogleCalendarStatus, useSyncGoogleCalendar } from '@/features/integrations/google-calendar-hooks'
import { useCalendarEvents, useUpdateCalendarEvent } from './hooks'
import { MonthView } from './MonthView'
import { TimeGridView } from './TimeGridView'
import { AgendaView } from './AgendaView'
import { EventDialog } from './EventDialog'
import { CALENDAR_CATEGORIES, eventTone } from './event-style'
import {
  buildWeekDays,
  formatDayTitle,
  formatMonthTitle,
  formatTime,
  formatWeekTitle,
  isSameDay,
  moveEventToDay,
  rangeForView,
  resizeEventEnd,
  shiftEventByMinutes,
  startOfDay,
  stepAnchor,
  type CalendarView,
} from './date-utils'
import { routes } from '@/lib/routes'

const VIEWS: CalendarView[] = ['day', 'week', 'month', 'agenda']

/**
 * The calendar (concept 23): the period and its switcher, then the day, week,
 * month or list; beside it the chosen day. Lessons, meetings and personal
 * time in their soft tints; Google's events read-only in amber.
 */
export function CalendarBoard({ initialView = 'month' }: { initialView?: CalendarView }) {
  const t = useTranslations('calendar')
  const locale = useLocale()
  const [view, setView] = useState<CalendarView>(initialView)
  const [anchor, setAnchor] = useState<Date>(() => new Date())
  const [selectedDay, setSelectedDay] = useState<Date>(() => startOfDay(new Date()))
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selected, setSelected] = useState<CalendarEventItem | null>(null)
  const [defaultStart, setDefaultStart] = useState<Date | null>(null)
  const userPickedView = useRef(false)

  // A phone starts on the list: a month grid doesn't fit a phone. Only while
  // the teacher hasn't picked a view, so a resize never overrides a choice.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function' || userPickedView.current) return
    if (window.matchMedia('(max-width: 1023px)').matches) setView('agenda')
  }, [])

  const chooseView = (next: CalendarView) => {
    userPickedView.current = true
    setView(next)
  }

  const { from, to } = rangeForView(view, anchor)
  const eventsQuery = useCalendarEvents({ from: from.toISOString(), to: to.toISOString() })
  const events = useMemo(() => eventsQuery.data?.items ?? [], [eventsQuery.data])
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
  const moveToDay = (event: CalendarEventItem, day: Date) => update.mutate({ id: event.id, patch: moveEventToDay(event, day) })
  const moveByMinutes = (event: CalendarEventItem, delta: number) =>
    update.mutate({ id: event.id, patch: shiftEventByMinutes(event, delta) })
  const resize = (event: CalendarEventItem, delta: number) => update.mutate({ id: event.id, patch: resizeEventEnd(event, delta) })

  const step = (dir: -1 | 1) =>
    setAnchor((current) => {
      const next = stepAnchor(view, current, dir)
      if (view === 'day') setSelectedDay(startOfDay(next))
      return next
    })
  const goToday = () => {
    setAnchor(new Date())
    setSelectedDay(startOfDay(new Date()))
  }

  const period =
    view === 'day' ? formatDayTitle(anchor, locale) : view === 'week' ? formatWeekTitle(anchor, locale) : formatMonthTitle(anchor, locale)
  const showSide = view !== 'agenda'
  const dayEvents = events
    .filter((event) => isSameDay(new Date(event.startsAt), selectedDay))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))

  return (
    <div className="ua-page">
      <PageHead
        eyebrow={t('eyebrow')}
        title={t('title')}
        sub={t('description')}
        actions={
          <Button tone="primary" icon={<Plus size={18} aria-hidden="true" />} onClick={() => openCreate(defaultCreateDate(view, anchor, selectedDay))}>
            {t('addEvent')}
          </Button>
        }
      />

      <div className="ua-toolbar ua-in">
        <div className="ua-daypick">
          <Button size="sm" iconOnly aria-label={t('previous')} onClick={() => step(-1)}>
            <ChevronLeft size={18} aria-hidden="true" />
          </Button>
          <span className="ua-period" aria-live="polite">
            {period}
          </span>
          <Button size="sm" iconOnly aria-label={t('next')} onClick={() => step(1)}>
            <ChevronRight size={18} aria-hidden="true" />
          </Button>
          <Button size="sm" tone="ghost" onClick={goToday}>
            {t('today')}
          </Button>
        </div>
        <Segmented
          label={t('viewLabel')}
          value={view}
          onChange={chooseView}
          options={VIEWS.map((value) => ({ value, label: t(value) }))}
        />
        <div className="ua-toolbar-end">
          <GoogleSyncStatus />
        </div>
      </div>

      <div className="ua-cal" data-side={showSide ? '' : undefined}>
        <section className="ua-card ua-cal-main ua-in" style={{ ['--i' as string]: 1 }} aria-label={period} data-view={view}>
          {eventsQuery.isError ? (
            <Problem title={t('loadError')} retryLabel={t('retry')} onRetry={() => void eventsQuery.refetch()} />
          ) : view === 'month' ? (
            <MonthView
              anchor={anchor}
              events={events}
              selectedDay={selectedDay}
              onSelectDay={(day) => setSelectedDay(startOfDay(day))}
              onSelectEvent={openEdit}
              onMoveEvent={moveToDay}
            />
          ) : view === 'agenda' ? (
            <AgendaView
              events={events}
              isLoading={eventsQuery.isLoading}
              onSelectEvent={openEdit}
              onCreate={() => openCreate(defaultCreateDate(view, anchor, selectedDay))}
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
          <ul className="ua-legend ua-cal-legend" aria-label={t('legend')}>
            {CALENDAR_CATEGORIES.map((category) => (
              <li key={category.key}>
                <i data-tone={category.tone} aria-hidden="true" />
                {t(`type.${category.labelKey}`)}
              </li>
            ))}
          </ul>
        </section>

        {showSide ? (
          <aside className="ua-card ua-cal-side ua-in" style={{ ['--i' as string]: 2 }} aria-labelledby="cal-side-title">
            <div className="ua-card-head">
              <div>
                <h2 id="cal-side-title" className="ua-card-title">
                  {formatDayTitle(selectedDay, locale)}
                </h2>
                <p className="ua-card-sub">{daysFromToday(selectedDay) === 0 ? t('today') : t('dayEvents')}</p>
              </div>
            </div>
            {dayEvents.length === 0 ? (
              <p className="ua-hint">{t('noDayEvents')}</p>
            ) : (
              <ul className="ua-cal-dayitems">
                {dayEvents.map((event) => {
                  const start = new Date(event.startsAt)
                  const end = new Date(event.endsAt)
                  const now = Date.now() >= start.getTime() && Date.now() < end.getTime()
                  return (
                    <li key={event.id}>
                      <button type="button" className="ua-cal-dayitem" onClick={() => openEdit(event)}>
                        <span className="ua-cal-time">
                          {event.allDay ? (
                            <small>{t('allDay')}</small>
                          ) : (
                            <>
                              <b>{formatTime(start, locale)}</b>
                              <small>{formatTime(end, locale)}</small>
                            </>
                          )}
                        </span>
                        <span className="ua-ev ua-ev-card" data-tone={eventTone(event)}>
                          <b>{event.title}</b>
                          {event.location ? <small>{event.location}</small> : null}
                          {now ? <em className="ua-chip" data-tone="accent">{t('now')}</em> : null}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="ua-form-actions" data-start="">
              <Button
                icon={<CalendarPlus size={17} aria-hidden="true" />}
                onClick={() => {
                  const start = new Date(selectedDay)
                  start.setHours(9, 0, 0, 0)
                  openCreate(start)
                }}
              >
                {t('addForDay')}
              </Button>
            </div>
          </aside>
        ) : null}
      </div>

      <EventDialog open={dialogOpen} onOpenChange={setDialogOpen} event={selected} defaultStart={defaultStart} />
    </div>
  )
}

/**
 * Google Calendar at a glance: connect it, or see when it last synced (and
 * sync again with a click).
 */
function GoogleSyncStatus() {
  const t = useTranslations('calendar')
  const locale = useLocale()
  const router = useRouter()
  const statusQuery = useGoogleCalendarStatus()
  const sync = useSyncGoogleCalendar()
  const status = statusQuery.data
  const goToSettings = () => router.push(routes.googleCalendar())

  if (!status || !status.configured || !status.connected) {
    return (
      <Button size="sm" tone="ghost" icon={<Link2 size={16} aria-hidden="true" />} onClick={goToSettings}>
        {status?.configured ? t('connectGoogle') : t('syncGoogle')}
      </Button>
    )
  }

  const last = status.integration?.lastSyncAt ? new Date(status.integration.lastSyncAt) : null
  const when = last ? (daysFromToday(last) === 0 ? clock(last, locale) : formatDayMonth(last, locale)) : null

  return (
    <button type="button" className="ua-sync" onClick={() => sync.mutate()} disabled={sync.isPending} title={t('syncNow')}>
      {sync.isPending ? <Loader2 size={15} className="ua-spin" aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
      {sync.isPending ? t('syncing') : when ? t('syncedAt', { time: when }) : t('synced')}
    </button>
  )
}

function defaultCreateDate(view: CalendarView, anchor: Date, selectedDay: Date): Date {
  const base = view === 'month' ? new Date(selectedDay) : view === 'agenda' ? new Date() : new Date(anchor)
  base.setHours(9, 0, 0, 0)
  return base
}
