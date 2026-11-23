import type { NotificationItem } from '@app/types'
import { routes } from '@/lib/routes'

/**
 * What a notification means to a teacher. The server writes titles for its
 * own logs ("Ai Generation ready", with the raw error as the body); the panel
 * names the thing instead ("Dars rejasi tayyor") from the notification's type
 * and the job it came from, and knows where that thing lives.
 */

export type NoticeKind =
  | 'lesson'
  | 'material'
  | 'presentation'
  | 'quiz'
  | 'summary'
  | 'students'
  | 'support'
  | 'export'
  | 'calendar'
  | 'emaktab'
  | 'other'

export interface Notice {
  id: string
  kind: NoticeKind
  /** A job that didn't finish. */
  failed: boolean
  unread: boolean
  createdAt: string
  /** Where tapping it goes, if anywhere. */
  href: string | null
  /**
   * The server's wording, used only for plain announcements (`system`), which
   * are written for people in the first place.
   */
  text: { title: string; body: string | null } | null
}

// BullMQ job names on the `ai-generation` queue are the feature names.
const AI_FEATURES: Record<string, NoticeKind> = {
  'lesson-plan': 'lesson',
  'lesson-refine': 'lesson',
  'resource-generate': 'material',
  'presentation-generate': 'presentation',
  'quiz-generate': 'quiz',
  'quiz-scan': 'quiz',
  'summary:teacher': 'summary',
  'summary:student': 'summary',
  'student-import': 'students',
  'intervention-suggestions': 'support',
}

const QUEUES: Record<string, NoticeKind> = {
  export: 'export',
  'sync-google-calendar': 'calendar',
  'sync-emaktab': 'emaktab',
}

const SECTIONS: Partial<Record<NoticeKind, string>> = {
  lesson: routes.library({ type: 'lesson' }),
  material: routes.library({ type: 'handout' }),
  presentation: routes.library({ type: 'slides' }),
  quiz: routes.library({ type: 'quiz' }),
  summary: routes.live(),
  students: routes.classes(),
  support: routes.classes(),
  calendar: routes.week(),
  emaktab: routes.classes(),
}

function text(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key]
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** Only in-app paths; a payload can't send the teacher off-site. */
function safeHref(href: string | null): string | null {
  return href && href.startsWith('/') && !href.startsWith('//') ? href : null
}

export function describeNotice(item: NotificationItem): Notice {
  const payload = item.payload ?? {}
  const queue = text(payload, 'queue')
  const job = text(payload, 'jobName')

  let kind: NoticeKind = 'other'
  if (queue === 'ai-generation' && job) kind = AI_FEATURES[job] ?? 'other'
  else if (queue) kind = QUEUES[queue] ?? 'other'
  else if (item.type === 'summary_ready') kind = 'summary'
  else if (item.type === 'risk_changed' || item.type === 'intervention_suggested') kind = 'support'

  const failed = item.type === 'job_failed'
  const sessionId = text(payload, 'sessionId')
  const studentId = text(payload, 'studentId')
  const classroomId = text(payload, 'classroomId')

  let href = safeHref(text(payload, 'href'))
  if (!href && !failed) {
    if (kind === 'summary' && sessionId) href = routes.recap(sessionId)
    else if (kind === 'support' && studentId)
      href = routes.student(studentId, { classroomId: classroomId || undefined })
    else href = SECTIONS[kind] ?? null
  }

  return {
    id: item.id,
    kind,
    failed,
    unread: !item.readAt,
    createdAt: item.createdAt,
    href,
    text: item.type === 'system' ? { title: item.title, body: item.body } : null,
  }
}

export type RelativeTime =
  | { unit: 'now' }
  | { unit: 'minutes' | 'hours' | 'days'; count: number }
  | { unit: 'yesterday' }
  | { unit: 'date' }

/** How long ago, in the steps a person says it. */
export function relativeTime(iso: string, nowMs: number): RelativeTime {
  const then = Date.parse(iso)
  const diff = Math.max(0, nowMs - then)
  const minute = 60_000
  if (diff < minute) return { unit: 'now' }
  if (diff < 60 * minute) return { unit: 'minutes', count: Math.floor(diff / minute) }
  if (diff < 24 * 60 * minute) return { unit: 'hours', count: Math.floor(diff / (60 * minute)) }

  const startOf = (ms: number) => {
    const d = new Date(ms)
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  }
  const days = Math.round((startOf(nowMs) - startOf(then)) / (24 * 60 * minute))
  if (days <= 1) return { unit: 'yesterday' }
  if (days < 7) return { unit: 'days', count: days }
  return { unit: 'date' }
}
