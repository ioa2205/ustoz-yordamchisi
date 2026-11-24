import type { LessonChatMessage } from '@app/types'
import type { AiLanguage, LessonPlanBody } from '@app/zod-schemas/ai'
import type { LessonChatArgs } from '@/features/live-class/useLessonChat'

export type AssistantTarget =
  | { kind: 'lesson'; id: string; title: string; text: string }
  | { kind: 'recap'; sessionId: string; title: string; transcript: string }

export const LIMITS = {
  question: 4_000,
  lesson: 20_000,
  transcript: 60_000,
  history: 20,
} as const

const MAX_HISTORY_MESSAGE_CHARS = 8_000

export const PROPOSAL_DISPLAY_FIELDS = [
  'title',
  'objectives',
  'materials',
  'activities',
  'homework',
  'boardPlan',
  'durationMinutes',
] as const

export const EDITABLE_LESSON_KEYS = [
  'title',
  'subject',
  'gradeLevel',
  'durationMinutes',
  'objectives',
  'materials',
  'activities',
  'homework',
  'boardPlan',
] as const

const VALID_INTERACTIONS = new Set([
  'lecture',
  'discussion',
  'group',
  'individual',
  'assessment',
  'other',
])

export const targetKey = (t: AssistantTarget): string =>
  t.kind === 'lesson' ? `lesson:${t.id}` : `recap:${t.sessionId}`

export function chipFor(
  t: AssistantTarget | null,
): { kind: AssistantTarget['kind']; title: string } | null {
  if (!t) return null
  return { kind: t.kind, title: t.title }
}

export function buildChatArgs(input: {
  question: string
  target: AssistantTarget | null
  withContext: boolean
  history: LessonChatMessage[]
  language?: AiLanguage | undefined
}): LessonChatArgs {
  const question = input.question.trim().slice(0, LIMITS.question)
  const history = input.history
    .map((msg) => ({
      role: msg.role,
      content: msg.content.trim().slice(0, MAX_HISTORY_MESSAGE_CHARS),
    }))
    .filter((msg) => msg.content.length > 0)
    .slice(-LIMITS.history)

  const args: LessonChatArgs = {
    question,
    history,
    ...(input.language ? { language: input.language } : {}),
  }

  if (input.withContext && input.target) {
    if (input.target.kind === 'lesson') {
      if (input.target.text.trim().length > 0) {
        args.lessonContext = input.target.text.slice(0, LIMITS.lesson)
      }
    } else if (input.target.transcript.trim().length > 0) {
      args.transcriptContext = input.target.transcript.slice(0, LIMITS.transcript)
    }
  }

  return args
}

export interface LessonTextActivity {
  title?: string | null | undefined
  durationMinutes?: number | null | undefined
  description?: string | null | undefined
}

export interface LessonTextSource {
  title?: string | null | undefined
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  durationMinutes?: number | null | undefined
  objectives?: readonly string[] | null | undefined
  materials?: readonly string[] | null | undefined
  activities?: readonly LessonTextActivity[] | null | undefined
  homework?: string | null | undefined
  boardPlan?: string | null | undefined
}

/**
 * Turns a lesson plan (either `LessonPlanBody` or an editor draft) into plain
 * text suitable for `lessonContext`.
 */
export function lessonToText(
  plan: LessonTextSource | (LessonPlanBody & { title: string }),
): string {
  const sections: string[] = []

  const title = plan.title?.trim() ?? ''
  const metaParts = [
    plan.subject?.trim() ?? '',
    plan.gradeLevel?.trim() ?? '',
    typeof plan.durationMinutes === 'number' && plan.durationMinutes > 0
      ? `${plan.durationMinutes} min`
      : '',
  ].filter(Boolean)

  if (title || metaParts.length > 0) {
    const header = [title, metaParts.length > 0 ? `(${metaParts.join(' · ')})` : '']
      .filter(Boolean)
      .join(' ')
    sections.push(header)
  }

  const objectives = (plan.objectives ?? []).map((item) => item.trim()).filter(Boolean)
  if (objectives.length > 0) {
    sections.push(`Objectives:\n${objectives.map((item) => `- ${item}`).join('\n')}`)
  }

  const activities = (plan.activities ?? []).filter(
    (act) => act.title?.trim() || act.description?.trim() || typeof act.durationMinutes === 'number',
  )
  if (activities.length > 0) {
    const lines = activities.map((act, index) => {
      const name = act.title?.trim() || `Activity ${index + 1}`
      const mins =
        typeof act.durationMinutes === 'number' && act.durationMinutes > 0
          ? ` (${act.durationMinutes} min)`
          : ''
      const desc = act.description?.trim()
      return desc ? `${index + 1}. ${name}${mins}: ${desc}` : `${index + 1}. ${name}${mins}`
    })
    sections.push(`Activities:\n${lines.join('\n')}`)
  }

  const materials = (plan.materials ?? []).map((item) => item.trim()).filter(Boolean)
  if (materials.length > 0) {
    sections.push(`Materials:\n${materials.map((item) => `- ${item}`).join('\n')}`)
  }

  const homework = plan.homework?.trim()
  if (homework) {
    sections.push(`Homework:\n${homework}`)
  }

  const boardPlan = plan.boardPlan?.trim()
  if (boardPlan) {
    sections.push(`Board plan:\n${boardPlan}`)
  }

  return sections.join('\n\n')
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function hasDisplayField(record: Record<string, unknown>): boolean {
  return PROPOSAL_DISPLAY_FIELDS.some((field) => record[field] !== undefined)
}

function sanitizeEditableFields(
  source: Record<string, unknown>,
  allowedKeys?: readonly string[],
): Record<string, unknown> {
  const allowSet = allowedKeys ? new Set(allowedKeys) : null
  const out: Record<string, unknown> = {}

  for (const key of EDITABLE_LESSON_KEYS) {
    if (allowSet && !allowSet.has(key)) continue
    const val = source[key]
    if (val === undefined) continue

    if (key === 'title' || key === 'subject') {
      if (typeof val === 'string' && val.trim().length > 0) {
        out[key] = val.trim().slice(0, key === 'title' ? 200 : 120)
      }
      continue
    }

    if (key === 'gradeLevel') {
      if (val === null) {
        out[key] = null
      } else if (typeof val === 'string') {
        out[key] = val.trim().slice(0, 40)
      }
      continue
    }

    if (key === 'durationMinutes') {
      if (val === null) {
        out[key] = null
      } else if (typeof val === 'number' && Number.isInteger(val) && val >= 5 && val <= 240) {
        out[key] = val
      }
      continue
    }

    if (key === 'objectives' || key === 'materials') {
      if (Array.isArray(val)) {
        out[key] = val
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim().slice(0, 300))
          .filter((item) => item.length > 0)
          .slice(0, 20)
      }
      continue
    }

    if (key === 'activities') {
      if (Array.isArray(val)) {
        const cleaned = val
          .map((item) => {
            const act = asRecord(item)
            if (!act) return null
            const minsRaw = act.durationMinutes
            const durationMinutes =
              typeof minsRaw === 'number' && Number.isFinite(minsRaw) && minsRaw >= 1
                ? Math.round(minsRaw)
                : 5
            const interaction =
              typeof act.interaction === 'string' && VALID_INTERACTIONS.has(act.interaction)
                ? act.interaction
                : 'other'
            return {
              title: typeof act.title === 'string' ? act.title : '',
              durationMinutes,
              description: typeof act.description === 'string' ? act.description : '',
              interaction,
            }
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)
          .slice(0, 20)
        out[key] = cleaned
      }
      continue
    }

    if (key === 'homework' || key === 'boardPlan') {
      if (val === null) {
        out[key] = null
      } else if (typeof val === 'string') {
        out[key] = val.trim().slice(0, key === 'homework' ? 2000 : 4000)
      }
    }
  }

  return out
}

/**
 * Extracts a strict-schema-safe lesson patch from a completed refine job result.
 * Returns `null` for stub results (e.g. `{ queuedOnly: true }`) that carry no
 * proposed lesson fields.
 */
export function extractProposedLesson(result: unknown): Record<string, unknown> | null {
  const root = asRecord(result)
  if (!root) return null

  const candidate = hasDisplayField(root)
    ? root
    : (asRecord(root.data) ?? asRecord(asRecord(root.response)?.data) ?? null)

  if (!candidate || !hasDisplayField(candidate)) return null

  const sanitized = sanitizeEditableFields(candidate)
  return hasDisplayField(sanitized) ? sanitized : null
}

/**
 * Captures only strict-schema-allowed fields from an editor draft so Apply
 * Undo PATCHes never fail validation with extra/readonly keys.
 */
export function pickLessonSnapshot(
  draft: Record<string, unknown>,
  keys?: readonly string[],
): Record<string, unknown> {
  return sanitizeEditableFields(draft, keys)
}
