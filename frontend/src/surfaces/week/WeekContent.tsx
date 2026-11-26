'use client'

import '@/styles/desk-week.css'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import type { CalendarSeriesCreateInput, GoogleCalendarStatus } from '@app/types'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { DashboardClassroom, WidgetStatus } from '@/components/dashboard/model'
import { Button, Card, Empty, LoadingRows, Problem, Skeleton } from '@/components/desk'
import type { WeekView } from '@/lib/routes'
import type { LinkableLesson } from './fixtures'
import { hasSundayEvents, weekDays } from './week-model'
import { AgendaList } from './parts/AgendaList'
import { DayList } from './parts/DayList'
import { EventDialog, type EventFormSubmit } from './parts/EventDialog'
import { MonthGrid } from './parts/MonthGrid'
import { MoveDialog } from './parts/MoveDialog'
import { SlotPanel } from './parts/SlotPanel'
import { TimetableSetup } from './parts/TimetableSetup'
import { WeekToolbar } from './parts/WeekToolbar'

const WeekGrid = dynamic(() => import('./parts/WeekGrid').then((m) => m.WeekGrid), {
  ssr: false,
  loading: WeekLoading,
})

function WeekLoading() {
  const t = useTranslations('app.states')
  return (
    <Card>
      <div style={{ display: 'grid', gap: 16 }}>
        <Skeleton width="35%" height={20} />
        <LoadingRows rows={5} label={t('loading')} />
      </div>
    </Card>
  )
}

export interface WeekContentProps {
  status: WidgetStatus
  view: WeekView
  date: string
  dateReady?: boolean | undefined
  now: Date | null
  isPhone: boolean
  showSunday: boolean
  events: CalendarEventItem[]
  classrooms: readonly DashboardClassroom[]
  googleStatus: GoogleCalendarStatus | undefined
  syncingGoogle: boolean
  selectedEvent: CalendarEventItem | null
  setupOpen: boolean
  linkableLessons: LinkableLesson[]
  lessonsLoading: boolean
  showingAllLessons: boolean
  mutating?: boolean | undefined
  onViewChange: (view: WeekView) => void
  onStep: (dir: -1 | 1) => void
  onToday: () => void
  onSelectDay: (date: string) => void
  onToggleSunday: (show: boolean) => void
  onSyncGoogle: () => void
  onRetry: () => void
  onSelectEvent: (event: CalendarEventItem | null) => void
  onSetupOpenChange: (open: boolean) => void
  onLinkPickerOpenChange: (open: boolean, showAll: boolean, search: string) => void
  onCreateSeries: (payload: CalendarSeriesCreateInput) => void
  onSaveEvent: (payload: EventFormSubmit, existing: CalendarEventItem | null) => void
  onMoveEvent: (event: CalendarEventItem, targetDate: string, startMinutes: number) => void
  onDeleteEvent: (event: CalendarEventItem, scope: 'one' | 'following') => void
  onLinkLesson: (event: CalendarEventItem, lessonPlanId: string) => void
  onUnlinkLesson: (event: CalendarEventItem) => void
}

function WeekGridMiniature() {
  return (
    <svg
      width="120"
      height="76"
      viewBox="0 0 120 76"
      fill="none"
      aria-hidden="true"
      className="yd-week-mini"
    >
      <rect x="4" y="6" width="24" height="18" rx="5" fill="var(--yd-sky-wash)" />
      <rect x="34" y="16" width="24" height="22" rx="5" fill="var(--yd-sky-wash)" />
      <rect x="64" y="8" width="24" height="18" rx="5" fill="var(--yd-fill-2)" />
      <rect x="94" y="22" width="22" height="20" rx="5" fill="var(--yd-sky-wash)" />
      <rect x="4" y="34" width="24" height="20" rx="5" fill="var(--yd-green-wash)" />
      <rect x="64" y="36" width="24" height="22" rx="5" fill="var(--yd-sky-wash)" />
      <circle cx="22" cy="12" r="2.5" fill="var(--yd-green)" />
      <circle cx="52" cy="22" r="2.5" fill="var(--yd-sky-mid)" />
    </svg>
  )
}

export function WeekContent({
  status,
  view,
  date,
  dateReady = true,
  now,
  isPhone,
  showSunday,
  events,
  classrooms,
  googleStatus,
  syncingGoogle,
  selectedEvent,
  setupOpen,
  linkableLessons,
  lessonsLoading,
  showingAllLessons,
  mutating,
  onViewChange,
  onStep,
  onToday,
  onSelectDay,
  onToggleSunday,
  onSyncGoogle,
  onRetry,
  onSelectEvent,
  onSetupOpenChange,
  onLinkPickerOpenChange,
  onCreateSeries,
  onSaveEvent,
  onMoveEvent,
  onDeleteEvent,
  onLinkLesson,
  onUnlinkLesson,
}: WeekContentProps) {
  const t = useTranslations('app')
  const [eventDialogOpen, setEventDialogOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CalendarEventItem | null>(null)
  const [draftDate, setDraftDate] = useState(date)
  const [draftHour, setDraftHour] = useState(9)
  const [movingEvent, setMovingEvent] = useState<CalendarEventItem | null>(null)

  const classroomMap = useMemo(
    () => new Map(classrooms.map((c) => [c.id, c])),
    [classrooms],
  )

  const includeSunday = useMemo(
    () => showSunday || hasSundayEvents(events, date),
    [showSunday, events, date],
  )

  const days = useMemo(
    () => weekDays(date, { sunday: includeSunday }),
    [date, includeSunday],
  )

  const isEmpty = status === 'ready' && events.length === 0

  function openCreateDialog(targetDate: string, hour = 9) {
    setEditingEvent(null)
    setDraftDate(targetDate)
    setDraftHour(hour)
    setEventDialogOpen(true)
  }

  function openEditDialog(target: CalendarEventItem) {
    onSelectEvent(null)
    setEditingEvent(target)
    setDraftDate(date)
    setDraftHour(9)
    setEventDialogOpen(true)
  }

  return (
    <div className="yd-week">
      <WeekToolbar
        view={view}
        date={date}
        periodReady={dateReady}
        days={days}
        showSunday={showSunday}
        isEmpty={isEmpty}
        googleStatus={googleStatus}
        syncingGoogle={syncingGoogle}
        onViewChange={onViewChange}
        onStep={onStep}
        onToday={onToday}
        onToggleSunday={onToggleSunday}
        onSyncGoogle={onSyncGoogle}
        onOpenSetup={() => onSetupOpenChange(true)}
        onOpenCreate={() => openCreateDialog(date, 9)}
      />

      {status === 'loading' ? (
        <WeekLoading />
      ) : status === 'error' ? (
        <Card>
          <Problem
            title={t('week.error.title')}
            retryLabel={t('common.retry')}
            onRetry={onRetry}
          />
        </Card>
      ) : isEmpty && view === 'week' ? (
        <Card className="yd-week-empty-card">
          <Empty
            mark={<WeekGridMiniature />}
            title={t('week.empty.title')}
            body={t('week.empty.body')}
            action={
              <div className="yd-week-empty-actions">
                <Button tone="primary" onClick={() => onSetupOpenChange(true)}>
                  {t('week.empty.action')}
                </Button>
                <Button tone="quiet" onClick={() => openCreateDialog(date, 9)}>
                  {t('week.empty.secondary')}
                </Button>
              </div>
            }
          />
        </Card>
      ) : view === 'day' ? (
        <DayList
          date={date}
          events={events}
          classrooms={classroomMap}
          onStepDay={(dir) => onStep(dir)}
          onSelectEvent={(ev) => onSelectEvent(ev)}
          onAddForDay={(day) => openCreateDialog(day, 9)}
        />
      ) : view === 'month' ? (
        <MonthGrid
          date={date}
          now={now}
          events={events}
          onSelectDay={onSelectDay}
        />
      ) : view === 'list' ? (
        <AgendaList
          events={events}
          classrooms={classroomMap}
          onSelectEvent={(ev) => onSelectEvent(ev)}
          onOpenSetup={() => onSetupOpenChange(true)}
        />
      ) : (
        <WeekGrid
          days={days}
          events={events}
          now={now}
          classrooms={classroomMap}
          isPhone={isPhone}
          onSelectDay={onSelectDay}
          onSelectEvent={(ev) => onSelectEvent(ev)}
          onQuickCreate={(day, hour) => openCreateDialog(day, hour)}
          onMoveEvent={onMoveEvent}
        />
      )}

      <SlotPanel
        open={selectedEvent !== null}
        onOpenChange={(next) => {
          if (!next) onSelectEvent(null)
        }}
        event={selectedEvent}
        isPhone={isPhone}
        classrooms={classroomMap}
        linkableLessons={linkableLessons}
        lessonsLoading={lessonsLoading}
        showingAllLessons={showingAllLessons}
        onLinkPickerOpenChange={onLinkPickerOpenChange}
        onLinkLesson={onLinkLesson}
        onUnlinkLesson={onUnlinkLesson}
        onEdit={openEditDialog}
        onMove={(target) => {
          onSelectEvent(null)
          setMovingEvent(target)
        }}
        onDelete={onDeleteEvent}
        busy={mutating}
      />

      <EventDialog
        open={eventDialogOpen}
        onOpenChange={setEventDialogOpen}
        event={editingEvent}
        defaultDate={draftDate}
        defaultHour={draftHour}
        classrooms={classrooms}
        busy={mutating}
        onSubmit={(payload, existing) => {
          onSaveEvent(payload, existing)
          setEventDialogOpen(false)
        }}
      />

      <TimetableSetup
        open={setupOpen}
        onOpenChange={onSetupOpenChange}
        defaultFromDate={date}
        classrooms={classrooms}
        busy={mutating}
        onSubmit={(payload) => {
          onCreateSeries(payload)
          onSetupOpenChange(false)
        }}
      />

      <MoveDialog
        open={movingEvent !== null}
        onOpenChange={(next) => {
          if (!next) setMovingEvent(null)
        }}
        event={movingEvent}
        busy={mutating}
        onSubmit={(ev, targetDate, startMinutes) => {
          onMoveEvent(ev, targetDate, startMinutes)
          setMovingEvent(null)
        }}
      />
    </div>
  )
}
