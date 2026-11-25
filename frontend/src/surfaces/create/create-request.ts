import type { AiLanguage, CreateLessonPlanRequest } from '@app/zod-schemas/ai'
import type {
  CreatePresentationManualInput,
  CreateQuizManualInput,
  CreateResourceManualInput,
  ResourceKind,
} from '@app/zod-schemas/library'
import type { DocKind } from '@/lib/routes'

export const DURATIONS = [30, 40, 45, 60, 80, 90] as const
export const DOC_KINDS: readonly DocKind[] = ['lesson', 'slides', 'quiz', 'handout']
export const HANDOUT_KINDS = ['WORKSHEET', 'EXERCISES', 'READING', 'STUDY_GUIDE'] as const satisfies readonly ResourceKind[]

export type CreateForm = {
  kind: DocKind
  classroomId: string | null
  eventId: string | null
  fromId: string | null
  topic: string
  subject: string
  grade: string
  language: AiLanguage
  durationMinutes: number
  notes: string
  handoutKind: ResourceKind
}

export type CreateErrors = Partial<Record<'topic' | 'subject' | 'grade', 'required'>>

export type CreateInitialParams = {
  kind?: DocKind | undefined
  classroomId?: string | undefined
  eventId?: string | undefined
  fromId?: string | undefined
  topic?: string | undefined
  subject?: string | undefined
  grade?: string | undefined
}

export type BlankDocPayload =
  | { kind: 'slides'; body: CreatePresentationManualInput }
  | { kind: 'quiz'; body: CreateQuizManualInput }
  | { kind: 'handout'; body: CreateResourceManualInput }

/**
 * Validates the Create form.
 * `topic` is always required; `subject` and `grade` are required when no class is chosen
 * (when a class is chosen, the class supplies subject/grade).
 */
export function validate(form: CreateForm): CreateErrors {
  const errors: CreateErrors = {}
  if (!form.topic.trim()) errors.topic = 'required'
  if (!form.classroomId) {
    if (!form.subject.trim()) errors.subject = 'required'
    if (!form.grade.trim()) errors.grade = 'required'
  }
  return errors
}

/** Builds the strict `POST /lessons/generate` body matching `createLessonPlanRequestSchema`. */
export function buildGenerateRequest(form: CreateForm): CreateLessonPlanRequest {
  const notes = form.notes.trim()
  const classroomId = form.classroomId?.trim()
  const calendarEventId = form.eventId?.trim()
  const rawDuration = Number.isFinite(form.durationMinutes) ? Math.round(form.durationMinutes) : 45
  const durationMinutes = Math.min(240, Math.max(5, rawDuration))

  return {
    language: form.language,
    input: {
      subject: form.subject.trim(),
      gradeLevel: form.grade.trim(),
      topic: form.topic.trim(),
      durationMinutes,
      ...(notes ? { notes } : {}),
    },
    ...(classroomId ? { classroomId } : {}),
    ...(calendarEventId ? { calendarEventId } : {}),
  }
}

/** Builds the prefilled blank-document body for kinds whose generate endpoint answers 501. */
export function buildBlankDoc(form: CreateForm): BlankDocPayload {
  const title = form.topic.trim()
  const subject = form.subject.trim()
  const grade = form.grade.trim()
  const gradeLevel = grade ? grade : null
  const language = form.language

  switch (form.kind) {
    case 'slides':
      return {
        kind: 'slides',
        body: {
          title,
          subject,
          gradeLevel,
          language,
          slides: [],
          tags: [],
        },
      }
    case 'quiz':
      return {
        kind: 'quiz',
        body: {
          title,
          subject,
          gradeLevel,
          language,
          questions: [],
          tags: [],
        },
      }
    case 'handout':
      return {
        kind: 'handout',
        body: {
          title,
          subject,
          gradeLevel,
          language,
          content: { kind: form.handoutKind, body: '' },
          tags: [],
        },
      }
    default:
      throw new Error(`Cannot build a blank document for kind "${form.kind}"`)
  }
}

/** Extracts the first scalar string param clipped to 200 characters. */
function clipParam(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value
  const trimmed = raw?.trim()
  return trimmed ? trimmed.slice(0, 200) : undefined
}

/** Parses `/app/create` searchParams into typed initial form values. */
export function parseCreateSearchParams(
  params: Record<string, string | string[] | undefined>,
): CreateInitialParams {
  const rawKind = clipParam(params.kind)
  const kind = DOC_KINDS.find((k) => k === rawKind)
  return {
    ...(kind ? { kind } : {}),
    ...(clipParam(params.classroomId) ? { classroomId: clipParam(params.classroomId) } : {}),
    ...(clipParam(params.event) ? { eventId: clipParam(params.event) } : {}),
    ...(clipParam(params.from) ? { fromId: clipParam(params.from) } : {}),
    ...(clipParam(params.topic) ? { topic: clipParam(params.topic) } : {}),
    ...(clipParam(params.subject) ? { subject: clipParam(params.subject) } : {}),
    ...(clipParam(params.grade) ? { grade: clipParam(params.grade) } : {}),
  }
}

/** Normalizes classroom grade strings (e.g. "9-A", "Grade 7", "10") to a clean grade value. */
export function normalizeGrade(raw: string | null | undefined): string {
  if (!raw) return ''
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (/^(1[01]|[1-9])$/.test(trimmed)) return trimmed
  const match = trimmed.match(/\b(1[01]|[1-9])\b/)
  if (match?.[1]) return match[1]
  return trimmed.slice(0, 40)
}

/** Extracts the persisted lesson plan id from an `ai-generation` job result. */
export function extractGeneratedLessonId(result: unknown): string | null {
  if (!result || typeof result !== 'object') return null
  const r = result as Record<string, unknown>
  for (const key of ['lessonPlanId', 'id', 'lessonId'] as const) {
    const val = r[key]
    if (typeof val === 'string' && val.trim().length > 0) return val.trim()
  }
  return null
}

/** Extracts the generated lesson title from an `ai-generation` job result if present. */
export function extractGeneratedLessonTitle(result: unknown): string | null {
  if (!result || typeof result !== 'object') return null
  const r = result as Record<string, unknown>
  const nested = r.response
  if (nested && typeof nested === 'object') {
    const data = (nested as Record<string, unknown>).data
    if (data && typeof data === 'object') {
      const title = (data as Record<string, unknown>).title
      if (typeof title === 'string' && title.trim().length > 0) return title.trim()
    }
  }
  if (typeof r.title === 'string' && r.title.trim().length > 0) return r.title.trim()
  return null
}
