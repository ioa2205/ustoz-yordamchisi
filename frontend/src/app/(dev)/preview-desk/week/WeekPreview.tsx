'use client'

import { useEffect, useState } from 'react'
import { toast } from '@app/ui'
import type { CalendarSeriesCreateInput } from '@app/types'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { WeekView } from '@/lib/routes'
import {
  PREVIEW_CLASSROOMS,
  PREVIEW_DATE,
  PREVIEW_EVENTS,
  PREVIEW_GOOGLE_STATUS,
  PREVIEW_LESSONS,
  PREVIEW_NOW,
  previewInitialView,
  type WeekPreviewState,
} from '@/surfaces/week/fixtures'
import { WeekContent } from '@/surfaces/week/WeekContent'
import type { EventFormSubmit } from '@/surfaces/week/parts/EventDialog'
import { movedEventRange, stepDate } from '@/surfaces/week/week-model'

export function WeekPreview({ state }: { state: WeekPreviewState }) {
  const [view, setView] = useState<WeekView>(() => previewInitialView(state))
  const [date, setDate] = useState<string>(PREVIEW_DATE)
  const [showSunday, setShowSunday] = useState(false)
  const [isPhone, setIsPhone] = useState(false)
  const [events, setEvents] = useState<CalendarEventItem[]>(() =>
    state === 'empty' ? [] : PREVIEW_EVENTS,
  )
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    state === 'slot' ? (PREVIEW_EVENTS[1]?.id ?? null) : null,
  )
  const [setupOpen, setSetupOpen] = useState(state === 'setup')
  const [showAllLessons, setShowAllLessons] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 759px)')
    const sync = () => setIsPhone(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const selectedEvent = selectedId
    ? events.find((e) => e.id === selectedId) ?? null
    : null

  const filteredLessons = selectedEvent?.classroomId && !showAllLessons
    ? PREVIEW_LESSONS.filter((l) => l.classroomId === selectedEvent.classroomId)
    : PREVIEW_LESSONS

  function handleSaveEvent(payload: EventFormSubmit, existing: CalendarEventItem | null) {
    if (existing) {
      setEvents((prev) =>
        prev.map((item) => (item.id === existing.id ? { ...item, ...payload } : item)),
      )
      return
    }
    const created: CalendarEventItem = {
      id: `preview-${Date.now()}`,
      title: payload.title,
      description: payload.description,
      location: payload.location,
      type: payload.type,
      startsAt: payload.startsAt,
      endsAt: payload.endsAt,
      allDay: payload.allDay,
      categoryId: null,
      classroomId: payload.classroomId,
      lessonPlanId: null,
      seriesId: null,
      lessonPlan: null,
    }
    setEvents((prev) => [...prev, created])
  }

  function handleMoveEvent(
    ev: CalendarEventItem,
    targetDate: string,
    startMinutes: number,
  ) {
    const prevRange = { startsAt: ev.startsAt, endsAt: ev.endsAt }
    const nextRange = movedEventRange(ev, targetDate, startMinutes)
    setEvents((prev) =>
      prev.map((item) => (item.id === ev.id ? { ...item, ...nextRange } : item)),
    )
    toast('Moved', {
      action: {
        label: 'Undo',
        onClick: () => {
          setEvents((prev) =>
            prev.map((item) => (item.id === ev.id ? { ...item, ...prevRange } : item)),
          )
        },
      },
    })
  }

  function handleCreateSeries(payload: CalendarSeriesCreateInput) {
    const seriesId = `ser-preview-${Date.now()}`
    const created: CalendarEventItem[] = payload.occurrences.map((occ, idx) => ({
      id: `${seriesId}-${idx}`,
      title: payload.title,
      description: payload.description ?? null,
      location: payload.location ?? null,
      type: payload.type ?? 'LESSON',
      startsAt: occ.startsAt,
      endsAt: occ.endsAt,
      allDay: false,
      categoryId: payload.categoryId ?? null,
      classroomId: payload.classroomId ?? null,
      lessonPlanId: null,
      seriesId,
      lessonPlan: null,
    }))
    setEvents((prev) => [...prev, ...created])
  }

  return (
    <WeekContent
      status="ready"
      view={view}
      date={date}
      now={PREVIEW_NOW}
      isPhone={isPhone}
      showSunday={showSunday}
      events={events}
      classrooms={PREVIEW_CLASSROOMS}
      googleStatus={PREVIEW_GOOGLE_STATUS}
      syncingGoogle={false}
      selectedEvent={selectedEvent}
      setupOpen={setupOpen}
      linkableLessons={filteredLessons}
      lessonsLoading={false}
      showingAllLessons={showAllLessons}
      onViewChange={setView}
      onStep={(dir) => setDate((curr) => stepDate(view, curr, dir))}
      onToday={() => setDate(PREVIEW_DATE)}
      onSelectDay={(targetDate) => {
        setView('day')
        setDate(targetDate)
        setSelectedId(null)
      }}
      onToggleSunday={setShowSunday}
      onSyncGoogle={() => toast.info('Google Calendar sync triggered (preview)')}
      onRetry={() => {}}
      onSelectEvent={(ev) => setSelectedId(ev?.id ?? null)}
      onSetupOpenChange={setSetupOpen}
      onLinkPickerOpenChange={(_open, showAll) => setShowAllLessons(showAll)}
      onCreateSeries={handleCreateSeries}
      onSaveEvent={handleSaveEvent}
      onMoveEvent={handleMoveEvent}
      onDeleteEvent={(ev, scope) => {
        setSelectedId(null)
        if (scope === 'following' && ev.seriesId) {
          const cutoff = Date.parse(ev.startsAt)
          setEvents((prev) =>
            prev.filter(
              (item) => !(item.seriesId === ev.seriesId && Date.parse(item.startsAt) >= cutoff),
            ),
          )
        } else {
          setEvents((prev) => prev.filter((item) => item.id !== ev.id))
        }
      }}
      onLinkLesson={(ev, lessonPlanId) => {
        const found = PREVIEW_LESSONS.find((l) => l.id === lessonPlanId)
        if (!found) return
        setEvents((prev) =>
          prev.map((item) =>
            item.id === ev.id
              ? {
                  ...item,
                  lessonPlanId: found.id,
                  lessonPlan: {
                    id: found.id,
                    title: found.title,
                    reviewedAt: found.reviewedAt,
                  },
                }
              : item,
          ),
        )
      }}
      onUnlinkLesson={(ev) => {
        setEvents((prev) =>
          prev.map((item) =>
            item.id === ev.id ? { ...item, lessonPlanId: null, lessonPlan: null } : item,
          ),
        )
      }}
    />
  )
}
