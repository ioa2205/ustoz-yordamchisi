import { z } from 'zod'

/**
 * Shared contract for the AI service. Mirrors `ai-service/app/schemas/lesson_plan.py`.
 *
 * Keep field names in lockstep with the Pydantic models — codegen (Phase 19)
 * will replace these handcrafted schemas with generated ones, but the field
 * names must already match so the cutover is a no-op.
 */

export const AI_LANGUAGES = ['en', 'ru', 'uz'] as const
export type AiLanguage = (typeof AI_LANGUAGES)[number]

export const AI_MODEL_CHOICES = ['auto', 'flash', 'reasoning', 'image'] as const
export type AiModelChoice = (typeof AI_MODEL_CHOICES)[number]

export const AI_ACTIVITY_INTERACTIONS = [
  'lecture',
  'discussion',
  'group',
  'individual',
  'assessment',
  'other',
] as const

export const lessonPlanInputCoreSchema = z
  .object({
    subject: z.string().trim().min(1).max(120),
    gradeLevel: z.string().trim().min(1).max(40),
    topic: z.string().trim().min(1).max(200),
    durationMinutes: z.number().int().min(5).max(240).default(45),
    objectives: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
    standards: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict()
export type LessonPlanInputCore = z.infer<typeof lessonPlanInputCoreSchema>

export const lessonPlanOptionsSchema = z
  .object({
    model: z.enum(AI_MODEL_CHOICES).default('auto'),
    temperature: z.number().min(0).max(2).optional(),
    maxOutputTokens: z.number().int().min(64).max(32_768).optional(),
    promptVersion: z.string().optional(),
  })
  .strict()
export type LessonPlanOptions = z.infer<typeof lessonPlanOptionsSchema>

/**
 * Frontend-facing body for `POST /api/v1/ai/lesson-plan`. The backend gateway
 * wraps this into the AI service's larger envelope (`userId`, `language`, …)
 * before calling the Python service.
 */
export const createLessonPlanRequestSchema = z
  .object({
    language: z.enum(AI_LANGUAGES).default('en'),
    input: lessonPlanInputCoreSchema,
    options: lessonPlanOptionsSchema.optional(),
    classroomId: z.string().min(1).optional(),
    calendarEventId: z.string().min(1).optional(),
  })
  .strict()
export type CreateLessonPlanRequest = z.infer<typeof createLessonPlanRequestSchema>

export const lessonActivitySchema = z
  .object({
    title: z.string(),
    durationMinutes: z.number().int().min(1),
    description: z.string(),
    interaction: z.enum(AI_ACTIVITY_INTERACTIONS),
  })
  .strict()
export type LessonActivity = z.infer<typeof lessonActivitySchema>

export const lessonPlanBodySchema = z
  .object({
    title: z.string(),
    subject: z.string(),
    gradeLevel: z.string(),
    durationMinutes: z.number().int(),
    language: z.enum(AI_LANGUAGES),
    objectives: z.array(z.string()),
    materials: z.array(z.string()),
    activities: z.array(lessonActivitySchema),
    homework: z.string().nullable().optional(),
    boardPlan: z.string().nullable().optional(),
    assessment: z.string().nullable().optional(),
  })
  .strict()
export type LessonPlanBody = z.infer<typeof lessonPlanBodySchema>

export const aiResponseMetaSchema = z
  .object({
    requestId: z.string(),
    feature: z.string(),
    model: z.string(),
    promptVersion: z.string(),
    inputTokens: z.number().int(),
    outputTokens: z.number().int(),
    /** Decimal serialized as string by the AI service. */
    estimatedCostUsd: z.union([z.string(), z.number()]),
    durationMs: z.number().int(),
    cacheHitRatio: z.number().nullable().optional(),
  })
  .strict()
export type AiResponseMeta = z.infer<typeof aiResponseMetaSchema>

export const lessonPlanResponseSchema = z
  .object({
    data: lessonPlanBodySchema,
    meta: aiResponseMetaSchema,
  })
  .strict()
export type LessonPlanResponse = z.infer<typeof lessonPlanResponseSchema>

/**
 * Frontend-facing body for `POST /api/v1/ai/lesson-chat` ("Ask about this
 * lesson"). History is replayed client-side each turn; the service is stateless.
 */
export const lessonChatMessageSchema = z
  .object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(8000),
  })
  .strict()
export type LessonChatMessage = z.infer<typeof lessonChatMessageSchema>

export const lessonChatRequestSchema = z
  .object({
    language: z.enum(AI_LANGUAGES).default('en'),
    question: z.string().trim().min(1).max(4000),
    lessonContext: z.string().max(20_000).optional(),
    transcriptContext: z.string().max(60_000).optional(),
    history: z.array(lessonChatMessageSchema).max(20).default([]),
    model: z.enum(AI_MODEL_CHOICES).default('auto'),
  })
  .strict()
export type LessonChatRequest = z.infer<typeof lessonChatRequestSchema>

export const lessonChatResponseSchema = z
  .object({
    answer: z.string(),
    meta: aiResponseMetaSchema,
  })
  .strict()
export type LessonChatResponse = z.infer<typeof lessonChatResponseSchema>

export const refineLessonRequestSchema = z
  .object({
    language: z.enum(AI_LANGUAGES).default('en'),
    plan: lessonPlanBodySchema,
    instruction: z.string().trim().min(1).max(2000),
    options: lessonPlanOptionsSchema.optional(),
  })
  .strict()
export type RefineLessonRequest = z.infer<typeof refineLessonRequestSchema>
