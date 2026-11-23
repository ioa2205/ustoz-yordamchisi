'use client'

import '@/styles/desk-today.css'

import { useMemo } from 'react'
import type { CalendarEventItem } from '@app/zod-schemas/calendar'
import type { AttentionStudent, DashboardClassroom, WidgetStatus } from '@/components/dashboard/model'
import {
  dayAgenda,
  nextDayFirstLesson,
  weekStrip,
  type TodayDraft,
} from './today-model'
import { AskBox } from './parts/AskBox'
import { DayTimeline } from './parts/DayTimeline'
import { FirstRun } from './parts/FirstRun'
import { NeedsAttention } from './parts/NeedsAttention'
import { NowCard } from './parts/NowCard'
import { RecentDrafts } from './parts/RecentDrafts'
import { TodayHeader } from './parts/TodayHeader'
import { WeekStrip } from './parts/WeekStrip'

export interface TodayContentProps {
  firstName: string | null
  now: Date | null
  welcome?: boolean | undefined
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
