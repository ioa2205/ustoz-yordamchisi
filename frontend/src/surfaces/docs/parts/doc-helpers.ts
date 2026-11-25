import type { SaveStatus } from '@/components/desk'

export const QUESTION_TYPES = [
  'MULTIPLE_CHOICE',
  'SHORT_ANSWER',
  'TRUE_FALSE',
  'OPEN_ENDED',
] as const
export type QuestionType = (typeof QUESTION_TYPES)[number]

export const QUIZ_LETTERS = 'ABCDEFGHIJ'

const VALID_INTERACTIONS = new Set([
  'lecture',
  'discussion',
  'group',
  'individual',
  'assessment',
  'other',
])

export interface LessonActivityShape {
  title?: string | undefined
  description?: string | undefined
  durationMinutes?: number | undefined
  interaction?: string | undefined
  [k: string]: unknown
}

export interface LessonShape {
  id?: string | undefined
  classroomId?: string | null | undefined
  title?: string | null | undefined
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  durationMinutes?: number | null | undefined
  language?: string | null | undefined
  topic?: string | null | undefined
  objectives?: string[] | undefined
  materials?: string[] | undefined
  activities?: LessonActivityShape[] | undefined
  homework?: string | null | undefined
  boardPlan?: string | null | undefined
  imageUrl?: string | null | undefined
  tags?: string[] | undefined
  reviewedAt?: string | null | undefined
  createdAt?: string | undefined
  updatedAt?: string | undefined
}

export interface SlideShape {
  title?: string | undefined
  bullets?: string[] | undefined
  body?: string | undefined
  notes?: string | undefined
  imageUrl?: string | null | undefined
}

export interface PresentationShape {
  id?: string | undefined
  title?: string | null | undefined
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  language?: string | null | undefined
  slides?: SlideShape[] | undefined
  tags?: string[] | undefined
  createdAt?: string | undefined
  updatedAt?: string | undefined
}

export interface QuizQuestionShape {
  prompt: string
  type: QuestionType
  choices?: string[] | undefined
  answer?: string | string[] | boolean | undefined
  points?: number | undefined
  rationale?: string | undefined
}

export interface QuizShape {
  id?: string | undefined
  title?: string | null | undefined
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  language?: string | null | undefined
  questions?: QuizQuestionShape[] | undefined
  tags?: string[] | undefined
  createdAt?: string | undefined
  updatedAt?: string | undefined
}

export interface ResourceContentShape {
  kind: string
  body: string
  answerKey?: string | undefined
  [k: string]: unknown
}

export interface ResourceShape {
  id?: string | undefined
  title?: string | null | undefined
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  language?: string | null | undefined
  content?: ResourceContentShape | undefined
  tags?: string[] | undefined
  createdAt?: string | undefined
  updatedAt?: string | undefined
}

export function saveStatusOf(mutation: {
  isPending: boolean
  isError: boolean
  isSuccess: boolean
}): SaveStatus {
  if (mutation.isPending) return 'saving'
  if (mutation.isError) return 'failed'
  if (mutation.isSuccess) return 'saved'
  return 'idle'
}

export function normalizeLessonActivities(list: LessonActivityShape[]) {
  return list.map((act) => {
    const mins =
      typeof act.durationMinutes === 'number' && Number.isFinite(act.durationMinutes) && act.durationMinutes >= 1
        ? Math.round(act.durationMinutes)
        : 5
    const interaction =
      typeof act.interaction === 'string' && VALID_INTERACTIONS.has(act.interaction)
        ? act.interaction
        : 'other'
    return {
      title: typeof act.title === 'string' ? act.title : '',
      description: typeof act.description === 'string' ? act.description : '',
      durationMinutes: mins,
      interaction,
    }
  })
}

export function answerText(answer: QuizQuestionShape['answer']): string {
  if (Array.isArray(answer)) return answer.join(', ')
  if (answer === null || answer === undefined) return ''
  return String(answer)
}

/** Whether a question is ready to hand out: text, a correct answer, points. */
export function checkQuizQuestion(q: QuizQuestionShape) {
  const prompt = Boolean(q.prompt?.trim())
  const text = answerText(q.answer).trim()
  const answer =
    q.type === 'MULTIPLE_CHOICE'
      ? Boolean(text) && (q.choices ?? []).some((choice) => choice.trim() === text)
      : q.type === 'TRUE_FALSE'
        ? typeof q.answer === 'boolean' || text === 'true' || text === 'false'
        : q.type === 'OPEN_ENDED'
          ? true
          : Boolean(text)
  const points = (q.points ?? 1) > 0
  return { prompt, answer, points, ready: prompt && answer && points }
}

export function languageCodeOf(raw: string | null | undefined): 'en' | 'ru' | 'uz' | null {
  if (!raw) return null
  const lower = raw.toLowerCase()
  if (lower === 'en' || lower === 'ru' || lower === 'uz') return lower
  return null
}

export function splitSlideLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}
