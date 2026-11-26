'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { Classroom } from '@app/types'
import { useConfirm } from '@/components/desk'
import { getFromCacheList } from '@/features/_shared/format'
import { useCalendarEvents } from '@/features/calendar/hooks'
import { useClassrooms } from '@/features/classrooms/hooks'
import { planTitle, useLessonPlan } from '@/features/live-class/useLessonPlan'
import { useScribeOptional } from '@/features/scribe/ScribeProvider'
import { useScribeStore } from '@/features/scribe/scribe-store'
import { routes } from '@/lib/routes'
import { useNow } from '@/lib/time/useNow'
import { localDateKey, todayWeekQueryRange } from '@/surfaces/today/today-model'
import { LiveContent, type LiveScreen } from './LiveContent'
import { resolveStart, timeLabel, todaysLessons } from './live-model'
import type { LessonRow } from './parts/LessonPick'

const FALLBACK_RANGE = {
  from: '1970-01-01T00:00:00.000Z',
  to: '1970-01-02T00:00:00.000Z',
}

/**
 * `/app/live`: focus mode over the unchanged scribe controller and store.
 * It reads `lesson`, `event` and `classroomId`; with only `event`, the event's
 * linked lesson plan is used.
 */
export function LiveView({
  lesson,
  event,
  classroomId,
}: {
  lesson: string | null
  event: string | null
  classroomId: string | null
}) {
  const t = useTranslations('app.live')
  const router = useRouter()
  const confirm = useConfirm()
  const controller = useScribeOptional()

  const phase = useScribeStore((s) => s.phase)
  const connection = useScribeStore((s) => s.connection)
  const micError = useScribeStore((s) => s.micError)
  const error = useScribeStore((s) => s.error)
  const startedAt = useScribeStore((s) => s.startedAt)
  const transcript = useScribeStore((s) => s.transcript)
  const bookmarks = useScribeStore((s) => s.bookmarks)
  const sessionId = useScribeStore((s) => s.sessionId)
  const storeLessonId = useScribeStore((s) => s.linkedLessonPlanId)
  const storeClassroomId = useScribeStore((s) => s.classroomId)
  const requestStart = useScribeStore((s) => s.requestStart)
  const reset = useScribeStore((s) => s.reset)

  const now = useNow()
  const dayKey = now ? localDateKey(now) : null
  const range = useMemo(() => {
    if (!now) return FALLBACK_RANGE
    return todayWeekQueryRange(now)
    // Re-key once per local calendar day rather than on every clock tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey])

  const calendar = useCalendarEvents(range, { enabled: Boolean(now) })
  const classroomsQuery = useClassrooms({ archived: false, pageSize: 50 })
  const events = useMemo(() => calendar.data?.items ?? [], [calendar.data])
  const classNames = useMemo(() => {
    const names = new Map<string, string>()
    for (const c of getFromCacheList<Classroom>(classroomsQuery.data?.pages)) names.set(c.id, c.name)
    return names
  }, [classroomsQuery.data])

  const rows = useMemo<LessonRow[]>(() => {
    if (!now) return []
    return todaysLessons(events, now).map((item) => ({
      id: item.id,
      title: item.lessonPlan?.title ?? item.title,
      time: timeLabel(item.startsAt),
      classroomName: item.classroomId ? (classNames.get(item.classroomId) ?? null) : null,
      lessonPlanId: item.lessonPlan?.id ?? item.lessonPlanId,
      classroomId: item.classroomId,
    }))
  }, [events, now, classNames])

  const [choice, setChoice] = useState<LessonRow | 'none' | null>(null)
  const chosen = choice && choice !== 'none' ? choice : null

  const eventItem = event ? events.find((item) => item.id === event) : undefined
  const start = resolveStart({ lesson, event: eventItem, classroomId })
  const lessonPlanId = storeLessonId ?? start.linkedLessonPlanId ?? chosen?.lessonPlanId ?? null
  const linkedClassId = storeClassroomId ?? start.classroomId ?? chosen?.classroomId ?? null

  const planQuery = useLessonPlan(lessonPlanId)
  const title =
    planTitle(planQuery.data) ?? eventItem?.title ?? chosen?.title ?? t('focus.noPlan')

  const recording = phase === 'recording' || phase === 'paused'
  const finished = phase === 'processing' || phase === 'complete'
  const hasContext = Boolean(
    lesson || event || classroomId || choice || storeLessonId || storeClassroomId,
  )
  const screen: LiveScreen =
    phase === 'error'
      ? 'error'
      : recording
        ? 'recording'
        : finished
          ? 'processing'
          : hasContext
            ? 'ready'
            : 'pick'

  // Guard closing the tab while recording.
  useEffect(() => {
    if (!recording) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [recording])

  // When recording stops and enters processing/complete, open the recap automatically.
  // Revisiting /app/live later while an earlier session is still processing lets the user open or dismiss it.
  const prevPhaseRef = useRef(phase)
  useEffect(() => {
    const prev = prevPhaseRef.current
    prevPhaseRef.current = phase
    if ((prev === 'recording' || prev === 'paused') && finished && sessionId) {
      router.replace(routes.recap(sessionId))
    }
  }, [phase, finished, sessionId, router])

  async function leave() {
    if (recording) {
      const ok = await confirm({
        title: t('focus.leaveTitle'),
        body: t('focus.leaveBody'),
        confirmLabel: t('focus.leaveConfirm'),
        cancelLabel: t('focus.leaveCancel'),
        tone: 'primary',
      })
      if (!ok) return
    }
    if (window.history.length > 1) router.back()
    else router.push(routes.today())
  }

  return (
    <LiveContent
      screen={screen}
      phase={phase}
      title={screen === 'pick' ? t('pageTitle') : title}
      lessons={rows}
      lessonsLoading={!now || calendar.isLoading}
      startedAt={startedAt}
      level={controller?.level ?? 0}
      connection={connection}
      transcript={transcript}
      bookmarkCount={bookmarks.length}
      errorMessage={micError ?? error}
      recapHref={sessionId ? routes.recap(sessionId) : null}
      onPickLesson={(row) => setChoice(row ?? 'none')}
      onStart={() =>
        requestStart({ linkedLessonPlanId: lessonPlanId, classroomId: linkedClassId })
      }
      onLeave={() => void leave()}
      onBookmark={(at) => controller?.addBookmark(at)}
      onTogglePause={() => controller?.togglePause()}
      onEnd={() => void controller?.endSession()}
      onRetry={() => void controller?.retryMic()}
      onCancel={reset}
      onReset={reset}
    />
  )
}
