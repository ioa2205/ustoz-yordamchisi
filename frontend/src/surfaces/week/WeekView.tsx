'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from '@app/ui'
import type { CalendarSeriesCreateInput, Classroom } from '@app/types'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import { useLocale, useTranslations } from 'next-intl'
import type { DashboardClassroom, WidgetStatus } from '@/components/dashboard/model'
import { getFromCacheList } from '@/features/_shared/format'
import {
  useCalendarEvents,
  useCreateCalendarEvent,
  useCreateCalendarSeries,
  useDeleteCalendarEvent,
  useDeleteCalendarSeries,
  useUpdateCalendarEvent,
} from '@/features/calendar/hooks'
import { useClassrooms } from '@/features/classrooms/hooks'
import {
  useGoogleCalendarStatus,
  useSyncGoogleCalendar,
} from '@/features/integrations/google-calendar-hooks'
import { useLessons } from '@/features/lessons/hooks'
import { formatDayMonth, formatTime } from '@/lib/dates'
import { routes, type WeekView as WeekViewKind } from '@/lib/routes'
import { useNow } from '@/lib/time/useNow'
import { useUiStore } from '@/stores/ui-store'
import type { LinkableLesson } from './fixtures'
import { type EventFormSubmit } from './parts/EventDialog'
import { WeekContent } from './WeekContent'
import {
  isValidDateKey,
  localDateKey,
  movedEventRange,
  queryRangeForView,
  stepDate,
} from './week-model'

export interface WeekViewProps {
  initialView?: WeekViewKind | undefined
  initialDate?: string | undefined
  initialEventId?: string | undefined
}

const FALLBACK_DATE = '2026-11-23'

export function WeekView({ initialView, initialDate, initialEventId }: WeekViewProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const router = useRouter()
  const now = useNow()

  const showSunday = useUiStore((s) => s.showSunday)
  const setShowSunday = useUiStore((s) => s.setShowSunday)

  const [view, setView] = useState<WeekViewKind>(initialView ?? 'week')
  const [date, setDate] = useState<string | null>(
    isValidDateKey(initialDate) ? initialDate : null,
  )
  const [selectedEventId, setSelectedEventId] = useState<string | null>(
    initialEventId ?? null,
  )
  const [setupOpen, setSetupOpen] = useState(false)
  const [isPhone, setIsPhone] = useState(false)
  const userPickedView = useRef(Boolean(initialView))

  const [linkPickerState, setLinkPickerState] = useState<{
    open: boolean
    showAll: boolean
    search: string
  }>({ open: false, showAll: false, search: '' })

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 759px)')
    const apply = () => {
      setIsPhone(mq.matches)
      if (!userPickedView.current) {
        setView(mq.matches ? 'day' : 'week')
      }
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    if (!date && now) {
      setDate(localDateKey(now))
    }
  }, [date, now])

  const activeDate = date ?? (now ? localDateKey(now) : FALLBACK_DATE)

  const syncUrl = useCallback(
    (next: { view: WeekViewKind; date: string; eventId: string | null }) => {
      router.replace(
        routes.week({
          view: next.view,
          date: next.date,
          ...(next.eventId ? { event: next.eventId } : {}),
        }),
        { scroll: false },
      )
    },
    [router],
  )

  const range = useMemo(
    () => queryRangeForView(view, activeDate),
    [view, activeDate],
  )
  const eventsQuery = useCalendarEvents(range, { enabled: Boolean(date) })
  const events = useMemo(() => eventsQuery.data?.items ?? [], [eventsQuery.data])

  const classroomsQuery = useClassrooms({ archived: false, pageSize: 50 })
  const classrooms = useMemo<DashboardClassroom[]>(
    () =>
      (classroomsQuery.data?.pages.flatMap((page) => page.items) ?? []).map(
        (c: Classroom) => ({ id: c.id, name: c.name, subject: c.subject }),
      ),
    [classroomsQuery.data],
  )

  const googleStatus = useGoogleCalendarStatus()
  const syncGoogle = useSyncGoogleCalendar()

  const createEvent = useCreateCalendarEvent()
  const updateEvent = useUpdateCalendarEvent()
  const deleteEvent = useDeleteCalendarEvent()
  const createSeries = useCreateCalendarSeries()
  const deleteSeries = useDeleteCalendarSeries()

  const selectedEvent = useMemo(
    () => (selectedEventId ? events.find((e) => e.id === selectedEventId) ?? null : null),
    [events, selectedEventId],
  )

  const lessonFilterClassroom =
    selectedEvent?.classroomId && !linkPickerState.showAll
      ? selectedEvent.classroomId
      : undefined
  const lessonsQuery = useLessons(
    {
      ...(lessonFilterClassroom ? { classroomId: lessonFilterClassroom } : {}),
      ...(linkPickerState.search.trim() ? { q: linkPickerState.search.trim() } : {}),
    },
    { enabled: linkPickerState.open },
  )

  const linkableLessons = useMemo<LinkableLesson[]>(() => {
    const raw = getFromCacheList<Record<string, unknown>>(lessonsQuery.data?.pages)
    return raw.map((item) => ({
      id: String(item.id ?? ''),
      title: String(item.title ?? t('kit.kinds.lesson')),
      subject: typeof item.subject === 'string' ? item.subject : null,
      gradeLevel: typeof item.gradeLevel === 'string' ? item.gradeLevel : null,
      classroomId: typeof item.classroomId === 'string' ? item.classroomId : null,
      reviewedAt: typeof item.reviewedAt === 'string' ? item.reviewedAt : null,
    }))
  }, [lessonsQuery.data, t])

  const onLinkPickerOpenChange = useCallback(
    (open: boolean, showAll: boolean, search: string) => {
      setLinkPickerState({ open, showAll, search })
    },
    [],
  )

  const status: WidgetStatus = !date
    ? 'loading'
    : eventsQuery.isError
      ? 'error'
      : eventsQuery.isPending
        ? 'loading'
        : 'ready'

  function handleViewChange(nextView: WeekViewKind) {
    userPickedView.current = true
    setView(nextView)
    syncUrl({ view: nextView, date: activeDate, eventId: selectedEventId })
  }

  function handleStep(dir: -1 | 1) {
    const nextDate = stepDate(view, activeDate, dir)
    setDate(nextDate)
    syncUrl({ view, date: nextDate, eventId: selectedEventId })
  }

  function handleToday() {
    const todayKey = localDateKey(now ?? new Date())
    setDate(todayKey)
    syncUrl({ view, date: todayKey, eventId: selectedEventId })
  }

  function handleSelectDay(targetDate: string) {
    userPickedView.current = true
    setView('day')
    setDate(targetDate)
    setSelectedEventId(null)
    syncUrl({ view: 'day', date: targetDate, eventId: null })
  }

  function handleSelectEvent(ev: CalendarEventItem | null) {
    const nextId = ev?.id ?? null
    setSelectedEventId(nextId)
    syncUrl({ view, date: activeDate, eventId: nextId })
  }

  function handleMoveEvent(
    ev: CalendarEventItem,
    targetDate: string,
    startMinutes: number,
  ) {
    if (ev.type === 'GOOGLE') return
    const prev = { startsAt: ev.startsAt, endsAt: ev.endsAt }
    const next = movedEventRange(ev, targetDate, startMinutes)
    updateEvent.mutate(
      { id: ev.id, patch: next },
      {
        onSuccess: () => {
          const movedDate = new Date(next.startsAt)
          const when = `${formatDayMonth(movedDate, locale)} ${formatTime(movedDate, locale)}`
          toast(t('week.toasts.moved', { when }), {
            action: {
              label: t('week.toasts.undo'),
              onClick: () => {
                updateEvent.mutate(
                  { id: ev.id, patch: prev },
                  {
                    onSuccess: () => toast.success(t('week.toasts.undone')),
                    onError: () => toast.error(t('week.toasts.error')),
                  },
                )
              },
            },
          })
        },
        onError: () => toast.error(t('week.toasts.error')),
      },
    )
  }

  function handleSaveEvent(payload: EventFormSubmit, existing: CalendarEventItem | null) {
    if (existing) {
      updateEvent.mutate(
        { id: existing.id, patch: payload },
        {
          onSuccess: () => toast.success(t('week.toasts.saved')),
          onError: () => toast.error(t('week.toasts.error')),
        },
      )
      return
    }
    createEvent.mutate(payload, {
      onSuccess: () => toast.success(t('week.toasts.saved')),
      onError: () => toast.error(t('week.toasts.error')),
    })
  }

  function handleDeleteEvent(ev: CalendarEventItem, scope: 'one' | 'following') {
    if (scope === 'following' && ev.seriesId) {
      deleteSeries.mutate(
        { seriesId: ev.seriesId, from: ev.startsAt },
        {
          onSuccess: () => {
            handleSelectEvent(null)
            toast.success(t('week.toasts.deletedFollowing'))
          },
          onError: () => toast.error(t('week.toasts.error')),
        },
      )
      return
    }
    deleteEvent.mutate(
      { id: ev.id },
      {
        onSuccess: () => {
          handleSelectEvent(null)
          toast.success(t('week.toasts.deleted'))
        },
        onError: () => toast.error(t('week.toasts.error')),
      },
    )
  }

  function handleCreateSeries(payload: CalendarSeriesCreateInput) {
    createSeries.mutate(payload, {
      onSuccess: (res) => toast.success(t('week.toasts.seriesCreated', { count: res.count })),
      onError: () => toast.error(t('week.toasts.error')),
    })
  }

  function handleLinkLesson(ev: CalendarEventItem, lessonPlanId: string) {
    updateEvent.mutate(
      { id: ev.id, patch: { lessonPlanId } },
      {
        onSuccess: () => toast.success(t('week.toasts.linked')),
        onError: () => toast.error(t('week.toasts.error')),
      },
    )
  }

  function handleUnlinkLesson(ev: CalendarEventItem) {
    updateEvent.mutate(
      { id: ev.id, patch: { lessonPlanId: null } },
      {
        onSuccess: () => toast.success(t('week.toasts.unlinked')),
        onError: () => toast.error(t('week.toasts.error')),
      },
    )
  }

  const mutating =
    createEvent.isPending ||
    updateEvent.isPending ||
    deleteEvent.isPending ||
    createSeries.isPending ||
    deleteSeries.isPending

  return (
    <WeekContent
      status={status}
      view={view}
      date={activeDate}
      dateReady={Boolean(date)}
      now={now}
      isPhone={isPhone}
      showSunday={showSunday}
      events={events}
      classrooms={classrooms}
      googleStatus={googleStatus.data}
      syncingGoogle={syncGoogle.isPending}
      selectedEvent={selectedEvent}
      setupOpen={setupOpen}
      linkableLessons={linkableLessons}
      lessonsLoading={lessonsQuery.isPending}
      showingAllLessons={linkPickerState.showAll}
      mutating={mutating}
      onViewChange={handleViewChange}
      onStep={handleStep}
      onToday={handleToday}
      onSelectDay={handleSelectDay}
      onToggleSunday={setShowSunday}
      onSyncGoogle={() => {
        syncGoogle.mutate(undefined, {
          onSuccess: () => toast.success(t('week.toasts.synced')),
          onError: () => toast.error(t('week.toasts.error')),
        })
      }}
      onRetry={() => void eventsQuery.refetch()}
      onSelectEvent={handleSelectEvent}
      onSetupOpenChange={setSetupOpen}
      onLinkPickerOpenChange={onLinkPickerOpenChange}
      onCreateSeries={handleCreateSeries}
      onSaveEvent={handleSaveEvent}
      onMoveEvent={handleMoveEvent}
      onDeleteEvent={handleDeleteEvent}
      onLinkLesson={handleLinkLesson}
      onUnlinkLesson={handleUnlinkLesson}
    />
  )
}
