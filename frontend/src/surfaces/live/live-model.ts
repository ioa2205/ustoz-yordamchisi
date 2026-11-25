import type { CalendarEventItem } from '@app/types'
import { localDateKey } from '@/surfaces/today/today-model'

const pad2 = (n: number) => String(n).padStart(2, '0')

/** `mm:ss`, or `h:mm:ss` from an hour on. */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = `${pad2(m)}:${pad2(s)}`
  return h > 0 ? `${h}:${mm}` : mm
}

/** `m:ss` for a position in the transcript. */
export function formatMark(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(total / 60)}:${pad2(total % 60)}`
}

/** Local `HH:mm` of an ISO instant. */
export function timeLabel(iso: string): string {
  const date = new Date(iso)
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

/** Timed LESSON events on `now`'s local day, in time order. */
export function todaysLessons(
  events: readonly CalendarEventItem[],
  now: Date,
): CalendarEventItem[] {
  const key = localDateKey(now)
  return events
    .filter(
      (event) =>
        event.type === 'LESSON' && !event.allDay && localDateKey(new Date(event.startsAt)) === key,
    )
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
}

export interface LiveStart {
  linkedLessonPlanId: string | null
  classroomId: string | null
}

/**
 * What a session is linked to. An explicit `?lesson` wins; with only `?event`
 * the event's linked lesson plan is used (P3); `?classroomId` falls back to
 * the event's class.
 */
export function resolveStart(input: {
  lesson: string | null
  event: CalendarEventItem | undefined
  classroomId: string | null
}): LiveStart {
  const { lesson, event, classroomId } = input
  return {
    linkedLessonPlanId: lesson ?? event?.lessonPlan?.id ?? event?.lessonPlanId ?? null,
    classroomId: classroomId ?? event?.classroomId ?? null,
  }
}

/** A transcript as plain text for the assistant: one `[m:ss] line` per chunk. */
export function transcriptToText(
  chunks: ReadonlyArray<{ startMs: number; text: string }>,
): string {
  return chunks
    .map((chunk) => ({ mark: formatMark(chunk.startMs), text: chunk.text.trim() }))
    .filter((chunk) => chunk.text.length > 0)
    .map((chunk) => `[${chunk.mark}] ${chunk.text}`)
    .join('\n')
}
