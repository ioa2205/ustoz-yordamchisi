import type { AiLanguage, LessonPlanInputCore, LessonPlanOptions } from '@app/zod-schemas/ai'

/**
 * The shape NestJS sends to the Python service for a lesson-plan call.
 * Matches `app/schemas/lesson_plan.py:LessonPlanInput`.
 */
export interface AiLessonPlanRequest {
  userId: string
  language: AiLanguage
  input: LessonPlanInputCore
  options?: LessonPlanOptions
}
