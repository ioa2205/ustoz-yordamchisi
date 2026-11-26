'use client'

import '@/styles/desk-today.css'

import { memo, useMemo } from 'react'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { AttentionStudent, DashboardClassroom, WidgetStatus } from '@/components/dashboard/model'
import {
  dayAgenda,
  nextDayFirstLesson,
  weekStrip,
  type TodayDraft,
} from './today-model'
import { AskBox as AskBoxPart } from './parts/AskBox'
import { DayTimeline as DayTimelinePart } from './parts/DayTimeline'
import { FirstRun as FirstRunPart } from './parts/FirstRun'
import { NeedsAttention as NeedsAttentionPart } from './parts/NeedsAttention'
import { NowCard as NowCardPart } from './parts/NowCard'
import { RecentDrafts as RecentDraftsPart } from './parts/RecentDrafts'
import { TodayHeader as TodayHeaderPart, type TodayHeaderInitial } from './parts/TodayHeader'
import { WeekStrip as WeekStripPart } from './parts/WeekStrip'

// Each section re-renders only when its own props change (P15).
const AskBox = memo(AskBoxPart)
const DayTimeline = memo(DayTimelinePart)
const FirstRun = memo(FirstRunPart)
const NeedsAttention = memo(NeedsAttentionPart)
const NowCard = memo(NowCardPart)
const RecentDrafts = memo(RecentDraftsPart)
const TodayHeader = memo(TodayHeaderPart)
const WeekStrip = memo(WeekStripPart)

export interface TodayContentProps {
  firstName: string | null
  now: Date | null
  welcome?: boolean | undefined
  initialHeader?: TodayHeaderInitial | null | undefined
  schedule: {
    status: WidgetStatus
    events: CalendarEventItem[]
  }
  classrooms: {
    status: WidgetStatus
    items: readonly DashboardClassroom[]
  }
  attention: {
    status: WidgetStatus
    students: AttentionStudent[]
  }
  drafts: {
    status: WidgetStatus
    items: TodayDraft[]
  }
  onAsk: (text: string) => void
  onToggleFavorite: (item: TodayDraft) => void
  onRetry: {
    schedule: () => void
    attention: () => void
    drafts: () => void
  }
}

export function TodayContent({
  firstName,
  now,
  welcome,
  initialHeader,
  schedule,
  classrooms,
  attention,
  drafts,
  onAsk,
  onToggleFavorite,
  onRetry,
}: TodayContentProps) {
  const classroomMap = useMemo(
    () => new Map(classrooms.items.map((classroom) => [classroom.id, classroom])),
    [classrooms.items],
  )

  const agenda = useMemo(
    () =>
      now
        ? dayAgenda(schedule.events, now)
        : { rows: [], current: null, next: null, left: 0, unprepared: 0, totalLessons: 0 },
    [schedule.events, now],
  )

  const weekDays = useMemo(
    () => (now ? weekStrip(schedule.events, now) : []),
    [schedule.events, now],
  )

  const tomorrowFirst = useMemo(
    () => (now ? nextDayFirstLesson(schedule.events, now) : null),
    [schedule.events, now],
  )

  const isFirstRun =
    Boolean(welcome) || (classrooms.status === 'ready' && classrooms.items.length === 0)

  const hasClasses = classrooms.items.length > 0
  const hasSchedule = schedule.events.some((event) => event.type === 'LESSON')
  const hasDrafts = drafts.items.length > 0

  return (
    <div className="yd-today">
      <div className="yd-today-grid">
        <div className="yd-today-span-full">
          <TodayHeader
            firstName={firstName}
            now={now}
            initial={initialHeader ?? null}
            totalLessons={agenda.totalLessons}
            unprepared={agenda.unprepared}
            firstRun={isFirstRun}
            scheduleLoading={schedule.status === 'loading'}
          />
        </div>

        <div className="yd-today-primary">
          {isFirstRun ? (
            <FirstRun hasClasses={hasClasses} hasSchedule={hasSchedule} hasDrafts={hasDrafts} />
          ) : (
            <>
              <NowCard
                status={schedule.status}
                now={now}
                current={agenda.current}
                next={agenda.next}
                totalLessons={agenda.totalLessons}
                tomorrowFirst={tomorrowFirst}
                classrooms={classroomMap}
                onRetry={onRetry.schedule}
              />
              <DayTimeline
                status={schedule.status}
                now={now}
                rows={agenda.rows}
                classrooms={classroomMap}
                onRetry={onRetry.schedule}
              />
            </>
          )}
        </div>

        <div className="yd-today-aside">
          <NeedsAttention
            status={attention.status}
            students={attention.students}
            onRetry={onRetry.attention}
          />
          <AskBox onAsk={onAsk} />
          <RecentDrafts
            status={drafts.status}
            items={drafts.items}
            onToggleFavorite={onToggleFavorite}
            onRetry={onRetry.drafts}
          />
        </div>

        <div className="yd-today-span-full">
          <WeekStrip
            status={schedule.status}
            now={now}
            days={weekDays}
            onRetry={onRetry.schedule}
          />
        </div>
      </div>
    </div>
  )
}
