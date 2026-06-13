'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Link2,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import type { CalendarEventItem } from '@app/types'
import { Button, ErrorState, cn } from '@app/ui'
import {
  useGoogleCalendarStatus,
  useSyncGoogleCalendar,
} from '@/features/integrations/google-calendar-hooks'
import { formatRelativeTime } from '@/features/_shared/format'
import { useCalendarEvents, useUpdateCalendarEvent } from './hooks'
import { MonthView } from './MonthView'
import { TimeGridView } from './TimeGridView'
import { AgendaView } from './AgendaView'
import { EventDialog } from './EventDialog'
import { CALENDAR_CATEGORIES } from './event-style'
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

const VIEWS: CalendarView[] = ['agenda', 'month', 'week', 'day']

export function CalendarBoard({ initialView = 'month' }: { initialView?: CalendarView }) {
  const t = useTranslations('calendar')
  const router = useRouter()
  const [view, setView] = useState<CalendarView>(initialView)
  const [anchor, setAnchor] = useState<Date>(() => new Date())
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selected, setSelected] = useState<CalendarEventItem | null>(null)
  const [defaultStart, setDefaultStart] = useState<Date | null>(null)
  const userPickedView = useRef(false)

  // Mobile defaults to the agenda list — a month grid is unusable on a phone
  // (plan.md §2.7). Only auto-switch if the user hasn't picked a view yet, so we
  // never override an explicit choice on resize.
  useEffect(() => {
    if (typeof window === 'undefined' || userPickedView.current) return
    if (window.matchMedia('(max-width: 1023px)').matches) {
      setView('agenda')
    }
  }, [])

  const chooseView = (next: CalendarView) => {
    userPickedView.current = true
    setView(next)
  }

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
    view === 'day'
      ? formatDayTitle(anchor)
      : view === 'week'
        ? weekTitle(anchor)
        : formatMonthTitle(anchor)

  const isAgenda = view === 'agenda'

  return (
    <div className={cn('flex flex-col', !isAgenda && 'h-[calc(100dvh-11rem)]')}>
      {/* ---- Toolbar ---- */}
      <div className="flex flex-col gap-3 border-b border-border px-page-x py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setAnchor(new Date())}>
            {t('today')}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('previous')}
            onClick={() => setAnchor((a) => stepAnchor(view, a, -1))}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('next')}
            onClick={() => setAnchor((a) => stepAnchor(view, a, 1))}
          >
            <ChevronRight className="size-4" />
          </Button>
          <h2 className="ml-1 truncate font-display text-lg font-medium tracking-[-0.01em]">
            {title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label={t('viewLabel')}
            className="flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-card p-0.5"
          >
            {VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => chooseView(v)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  view === v
                    ? 'bg-foreground text-background'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t(v)}
              </button>
            ))}
          </div>
          <GoogleSyncStatus />
          <Button size="sm" onClick={() => openCreate(defaultCreateDate(view, anchor))}>
            <CalendarPlus className="size-4" />
            <span className="hidden sm:inline">{t('addEvent')}</span>
          </Button>
        </div>
      </div>

      {/* ---- Legend ---- */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-border px-page-x py-2">
        <span className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">
          {t('legend')}
        </span>
        {CALENDAR_CATEGORIES.map((category) => (
          <span
            key={category.key}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            <span
              aria-hidden="true"
              className={cn('size-2.5 rounded-full', category.dotClass)}
            />
            {t(`type.${category.labelKey}`)}
          </span>
        ))}
      </div>

      {/* ---- View ---- */}
      <div className={cn(isAgenda ? '' : 'min-h-0 flex-1')}>
        {eventsQuery.isError ? (
          <div className="px-page-x py-10">
            <ErrorState
              title={t('loadError')}
              onRetry={() => eventsQuery.refetch()}
              retryLabel={t('retry')}
            />
          </div>
        ) : view === 'month' ? (
          <MonthView
            anchor={anchor}
            events={events}
            onSelectSlot={openCreate}
            onSelectEvent={openEdit}
            onMoveEvent={moveToDay}
          />
        ) : view === 'agenda' ? (
          <AgendaView
            events={events}
            isLoading={eventsQuery.isLoading}
            onSelectEvent={openEdit}
            onCreate={() => openCreate(defaultCreateDate(view, anchor))}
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

/**
 * Google Calendar sync status chip. Surfaces the connection + last-sync state
 * plainly (plan.md §5 acceptance: sync status clear) and lets the teacher
 * trigger a sync inline when connected, or jump to settings to connect.
 */
function GoogleSyncStatus() {
  const t = useTranslations('calendar')
  const router = useRouter()
  const statusQuery = useGoogleCalendarStatus()
  const sync = useSyncGoogleCalendar()
  const status = statusQuery.data

  const goToSettings = () => router.push('/settings/integrations/google-calendar')

  // Not configured at the app level, or status still loading → minimal link out.
  if (!status || !status.configured) {
    return (
      <Button variant="outline" size="sm" onClick={goToSettings}>
        <RefreshCw className="size-4" />
        <span className="hidden sm:inline">{t('syncGoogle')}</span>
      </Button>
    )
  }

  if (!status.connected) {
    return (
      <Button variant="outline" size="sm" onClick={goToSettings}>
        <Link2 className="size-4" />
        <span className="hidden sm:inline">{t('connectGoogle')}</span>
      </Button>
    )
  }

  const lastSync = status.integration?.lastSyncAt
  const syncing = sync.isPending

  return (
    <button
      type="button"
      onClick={() => sync.mutate()}
      disabled={syncing}
      title={t('syncNow')}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-success/40 bg-success/10 px-3 text-xs font-medium text-foreground transition-colors hover:bg-success/15 disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {syncing ? (
        <Loader2 className="size-3.5 animate-spin text-success" />
      ) : (
        <Check className="size-3.5 text-success" />
      )}
      <span className="hidden sm:inline">
        {syncing
          ? t('syncing')
          : lastSync
            ? t('syncedAgo', { time: formatRelativeTime(lastSync) })
            : t('synced')}
      </span>
      <span className="sm:hidden">{syncing ? t('syncing') : t('synced')}</span>
    </button>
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
  const base = view === 'month' || view === 'agenda' ? new Date() : new Date(anchor)
  base.setHours(9, 0, 0, 0)
  return base
}
