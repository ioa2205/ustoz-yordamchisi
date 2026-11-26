'use client'

import { useMemo } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useAssistantStore } from '@/components/desk-shell/assistant/assistant-store'
import { useAssistantTarget } from '@/components/desk-shell/assistant/useAssistantTarget'
import { planTitle, useLessonPlan } from '@/features/live-class/useLessonPlan'
import {
  useScribeSession,
  useSessionAudioUrl,
  useSessionSummaries,
  useSessionTranscript,
} from '@/features/scribe/hooks'
import { routes } from '@/lib/routes'
import { formatDate } from '@/lib/dates'
import { localDateKey } from '@/surfaces/today/today-model'
import { transcriptToText } from './live-model'
import { RecapContent, type RecapStatus } from './RecapContent'

/** `/app/live/[sessionId]`: a finished lesson's summaries, links and the assistant. */
export function RecapView({ sessionId }: { sessionId: string }) {
  const t = useTranslations('app.live')
  const locale = useLocale()
  const setAssistantOpen = useAssistantStore((s) => s.setOpen)

  const session = useScribeSession(sessionId)
  const summaries = useSessionSummaries(sessionId, true)
  const audio = useSessionAudioUrl(sessionId, Boolean(summaries.data))
  const transcript = useSessionTranscript(sessionId, true)
  const lessonId = session.data?.linkedLessonPlanId ?? null
  const lessonQuery = useLessonPlan(lessonId)

  const title = planTitle(lessonQuery.data) ?? session.data?.title ?? t('recap.untitled')
  const classroomId = session.data?.classroomId ?? null
  const className = session.data?.classroom?.name ?? null
  const startedAt = session.data?.startedAt ?? null

  const meta = useMemo(() => {
    if (!startedAt) return className
    const date = formatDate(new Date(startedAt), locale, { dateStyle: 'long' })
    return className ? t('recap.meta', { date, classroom: className }) : date
  }, [startedAt, className, locale, t])

  const transcriptText = useMemo(
    () => (transcript.data ? transcriptToText(transcript.data) : ''),
    [transcript.data],
  )
  const teacherContent = summaries.data?.teacher.content
  const contextText = useMemo(() => {
    if (transcriptText.length > 0) return transcriptText
    return typeof teacherContent === 'string' ? teacherContent.trim() : ''
  }, [transcriptText, teacherContent])

  useAssistantTarget(
    contextText ? { kind: 'recap', sessionId, title, transcript: contextText } : null,
  )

  const status: RecapStatus =
    session.isError && !session.data
      ? 'error'
      : summaries.isError
        ? 'error'
        : summaries.data
          ? 'ready'
          : summaries.isLoading || session.isLoading
            ? 'loading'
            : 'pending'

  const journalDate = startedAt ? localDateKey(new Date(startedAt)) : undefined

  return (
    <RecapContent
      title={title}
      meta={meta}
      status={status}
      teacher={summaries.data?.teacher.content ?? null}
      student={summaries.data?.student.content ?? null}
      audioUrl={audio.data?.url ?? null}
      links={{
        lessonHref: lessonId ? routes.doc('lesson', lessonId) : null,
        journalHref: classroomId
          ? routes.classJournal(classroomId, { view: 'attendance', date: journalDate })
          : null,
        handoutHref: routes.create({
          kind: 'handout',
          classroomId: classroomId ?? undefined,
          topic: (planTitle(lessonQuery.data) ?? session.data?.title) || undefined,
        }),
      }}
      canAsk={contextText.length > 0}
      onAsk={() => setAssistantOpen(true)}
      onRetry={() => {
        void session.refetch()
        void summaries.refetch()
      }}
    />
  )
}
