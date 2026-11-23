import { z } from 'zod'
import { AI_LANGUAGES, lessonActivitySchema, lessonPlanBodySchema } from './ai.js'

/**
 * Query-string boolean. `z.coerce.boolean()` cannot be used: it applies
 * `Boolean(value)`, so the string `'false'` parses to `true`. Copied rather
 * than shared — see the note in `academic.ts`.
 */
const queryBoolean = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0', ''])])
  .transform((value) => value === true || value === 'true' || value === '1' || value === '')


export const LIBRARY_ITEM_TYPES = ['LESSON_PLAN', 'RESOURCE', 'PRESENTATION', 'QUIZ'] as const
export type LibraryItemType = (typeof LIBRARY_ITEM_TYPES)[number]

export const LIBRARY_LOCALES = ['EN', 'RU', 'UZ'] as const

const trimmedShort = z.string().trim().min(1).max(200)
const trimmedTag = z.string().trim().min(1).max(40)
const tagsField = z.array(trimmedTag).max(20).default([])

// ─── Lesson plan persistence shape ────────────────────────────────────────

export const lessonPlanActivitiesSchema = z.array(lessonActivitySchema).max(20)
export type LessonPlanActivities = z.infer<typeof lessonPlanActivitiesSchema>

export const createLessonPlanManualSchema = z
  .object({
    title: trimmedShort,
    subject: z.string().trim().min(1).max(120),
    gradeLevel: z.string().trim().max(40).nullable().optional(),
    language: z.enum(AI_LANGUAGES).default('en'),
    durationMinutes: z.number().int().min(5).max(240).optional(),
    objectives: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
    materials: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
    activities: lessonPlanActivitiesSchema.default([]),
    homework: z.string().trim().max(2000).nullable().optional(),
    boardPlan: z.string().trim().max(4000).nullable().optional(),
    topicId: z.string().min(1).nullable().optional(),
    classroomId: z.string().min(1).nullable().optional(),
    tags: tagsField,
  })
  .strict()
export type CreateLessonPlanManualInput = z.infer<typeof createLessonPlanManualSchema>

export const updateLessonPlanSchema = z
  .object({
    title: trimmedShort.optional(),
    subject: z.string().trim().min(1).max(120).optional(),
    gradeLevel: z.string().trim().max(40).nullable().optional(),
    durationMinutes: z.number().int().min(5).max(240).nullable().optional(),
    objectives: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
    materials: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
    activities: lessonPlanActivitiesSchema.optional(),
    homework: z.string().trim().max(2000).nullable().optional(),
    boardPlan: z.string().trim().max(4000).nullable().optional(),
    topicId: z.string().min(1).nullable().optional(),
    classroomId: z.string().min(1).nullable().optional(),
    reviewed: z.literal(true).optional(),
    tags: z.array(trimmedTag).max(20).optional(),
  })
  .strict()
export type UpdateLessonPlanInput = z.infer<typeof updateLessonPlanSchema>

export const lessonPlanItemSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  topicId: z.string().nullable(),
  classroomId: z.string().nullable(),
  title: z.string(),
  subject: z.string(),
  gradeLevel: z.string().nullable(),
  durationMinutes: z.number().int().nullable(),
  language: z.enum(LIBRARY_LOCALES),
  objectives: z.array(z.string()),
  materials: z.array(z.string()),
  activities: lessonPlanActivitiesSchema,
  homework: z.string().nullable(),
  boardPlan: z.string().nullable(),
  imageUrl: z.string().nullable(),
  tags: z.array(z.string()),
  promptVersion: z.string(),
  modelUsed: z.string(),
  reviewedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type LessonPlanItem = z.infer<typeof lessonPlanItemSchema>

// ─── Resource persistence shape ───────────────────────────────────────────

export const RESOURCE_KINDS = ['WORKSHEET', 'EXERCISES', 'READING', 'STUDY_GUIDE'] as const
export type ResourceKind = (typeof RESOURCE_KINDS)[number]

export const resourceContentSchema = z
  .object({
    kind: z.enum(RESOURCE_KINDS),
    body: z.string(),
    sections: z
      .array(
        z.object({
          title: z.string(),
          body: z.string(),
        }),
      )
      .optional(),
  })
  .passthrough()
export type ResourceContent = z.infer<typeof resourceContentSchema>

export const createResourceManualSchema = z
  .object({
    title: trimmedShort,
    subject: z.string().trim().min(1).max(120),
    gradeLevel: z.string().trim().max(40).nullable().optional(),
    language: z.enum(AI_LANGUAGES).default('en'),
    content: resourceContentSchema,
    tags: tagsField,
  })
  .strict()
export type CreateResourceManualInput = z.infer<typeof createResourceManualSchema>

export const updateResourceSchema = z
  .object({
    title: trimmedShort.optional(),
    subject: z.string().trim().min(1).max(120).optional(),
    gradeLevel: z.string().trim().max(40).nullable().optional(),
    content: resourceContentSchema.optional(),
    tags: z.array(trimmedTag).max(20).optional(),
  })
  .strict()
export type UpdateResourceInput = z.infer<typeof updateResourceSchema>

// ─── Presentation persistence shape ───────────────────────────────────────

export const presentationSlideSchema = z
  .object({
    title: z.string(),
    bullets: z.array(z.string()).default([]),
    notes: z.string().optional(),
    imageUrl: z.string().nullable().optional(),
  })
  .passthrough()
export type PresentationSlide = z.infer<typeof presentationSlideSchema>

export const presentationSlidesSchema = z.array(presentationSlideSchema).max(60)

export const createPresentationManualSchema = z
  .object({
    title: trimmedShort,
    subject: z.string().trim().min(1).max(120),
    gradeLevel: z.string().trim().max(40).nullable().optional(),
    language: z.enum(AI_LANGUAGES).default('en'),
    slides: presentationSlidesSchema,
    thumbnailUrl: z.string().url().nullable().optional(),
    tags: tagsField,
  })
  .strict()
export type CreatePresentationManualInput = z.infer<typeof createPresentationManualSchema>

export const updatePresentationSchema = z
  .object({
    title: trimmedShort.optional(),
    subject: z.string().trim().min(1).max(120).optional(),
    gradeLevel: z.string().trim().max(40).nullable().optional(),
    slides: presentationSlidesSchema.optional(),
    thumbnailUrl: z.string().url().nullable().optional(),
    tags: z.array(trimmedTag).max(20).optional(),
  })
  .strict()
export type UpdatePresentationInput = z.infer<typeof updatePresentationSchema>

// ─── Quiz persistence shape ───────────────────────────────────────────────

export const QUIZ_QUESTION_TYPES = [
  'MULTIPLE_CHOICE',
  'SHORT_ANSWER',
  'TRUE_FALSE',
  'OPEN_ENDED',
] as const
export type QuizQuestionType = (typeof QUIZ_QUESTION_TYPES)[number]

export const quizQuestionSchema = z
  .object({
    prompt: z.string(),
    type: z.enum(QUIZ_QUESTION_TYPES),
    choices: z.array(z.string()).optional(),
    answer: z.union([z.string(), z.array(z.string()), z.boolean()]).optional(),
    points: z.number().int().min(0).max(100).optional(),
    rationale: z.string().optional(),
  })
  .passthrough()
export type QuizQuestion = z.infer<typeof quizQuestionSchema>

export const quizQuestionsSchema = z.array(quizQuestionSchema).max(100)

export const createQuizManualSchema = z
  .object({
    title: trimmedShort,
    subject: z.string().trim().min(1).max(120),
    gradeLevel: z.string().trim().max(40).nullable().optional(),
    language: z.enum(AI_LANGUAGES).default('en'),
    questions: quizQuestionsSchema,
    tags: tagsField,
  })
  .strict()
export type CreateQuizManualInput = z.infer<typeof createQuizManualSchema>

export const updateQuizSchema = z
  .object({
    title: trimmedShort.optional(),
    subject: z.string().trim().min(1).max(120).optional(),
    gradeLevel: z.string().trim().max(40).nullable().optional(),
    questions: quizQuestionsSchema.optional(),
    tags: z.array(trimmedTag).max(20).optional(),
  })
  .strict()
export type UpdateQuizInput = z.infer<typeof updateQuizSchema>

// ─── Listing & library ───────────────────────────────────────────────────

export const listQuerySchema = z
  .object({
    cursor: z.string().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    subject: z.string().trim().min(1).max(120).optional(),
    gradeLevel: z.string().trim().min(1).max(40).optional(),
    q: z.string().trim().min(1).max(120).optional(),
    tags: z
      .union([z.string(), z.array(z.string())])
      .optional()
      .transform((v) => {
        if (v === undefined) return undefined
        const arr = Array.isArray(v) ? v : v.split(',')
        return arr.map((s) => s.trim()).filter(Boolean)
      }),
  })
  .strict()
export type ListQuery = z.infer<typeof listQuerySchema>

export const libraryQuerySchema = listQuerySchema.extend({
  type: z.enum(LIBRARY_ITEM_TYPES).optional(),
  favoritesOnly: queryBoolean.optional(),
})
export type LibraryQuery = z.infer<typeof libraryQuerySchema>

export const lessonsListQuerySchema = libraryQuerySchema.extend({
  classroomId: z.string().min(1).optional(),
})
export type LessonsListQuery = z.infer<typeof lessonsListQuerySchema>

export const librarySummarySchema = z.object({
  id: z.string(),
  type: z.enum(LIBRARY_ITEM_TYPES),
  title: z.string(),
  subject: z.string(),
  gradeLevel: z.string().nullable(),
  tags: z.array(z.string()),
  createdAt: z.string(),
  updatedAt: z.string(),
  isFavorite: z.boolean(),
  thumbnailUrl: z.string().nullable(),
})
export type LibrarySummary = z.infer<typeof librarySummarySchema>

export const paginatedListSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    items: z.array(item),
    nextCursor: z.string().nullable(),
  })

// ─── Favorites ────────────────────────────────────────────────────────────

export const favoriteRequestSchema = z
  .object({
    type: z.enum(LIBRARY_ITEM_TYPES),
    itemId: z.string().min(1),
  })
  .strict()
export type FavoriteRequest = z.infer<typeof favoriteRequestSchema>

// ─── Syllabus ─────────────────────────────────────────────────────────────

export const createUnitSchema = z
  .object({
    title: trimmedShort,
    description: z.string().trim().max(2000).nullable().optional(),
  })
  .strict()
export type CreateUnitInput = z.infer<typeof createUnitSchema>

export const updateUnitSchema = z
  .object({
    title: trimmedShort.optional(),
    description: z.string().trim().max(2000).nullable().optional(),
  })
  .strict()
export type UpdateUnitInput = z.infer<typeof updateUnitSchema>

export const createTopicSchema = createUnitSchema
export type CreateTopicInput = CreateUnitInput

export const updateTopicSchema = updateUnitSchema
export type UpdateTopicInput = UpdateUnitInput

export const reorderUnitsSchema = z
  .object({
    classroomId: z.string().min(1),
    unitIds: z.array(z.string().min(1)).min(1),
  })
  .strict()
export type ReorderUnitsInput = z.infer<typeof reorderUnitsSchema>

export const reorderTopicsSchema = z
  .object({
    unitId: z.string().min(1),
    topicIds: z.array(z.string().min(1)).min(1),
  })
  .strict()
export type ReorderTopicsInput = z.infer<typeof reorderTopicsSchema>

export const unitResponseSchema = z.object({
  id: z.string(),
  classroomId: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  order: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type UnitResponse = z.infer<typeof unitResponseSchema>

export const topicResponseSchema = z.object({
  id: z.string(),
  unitId: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  order: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type TopicResponse = z.infer<typeof topicResponseSchema>

export const syllabusResponseSchema = z.object({
  units: z.array(
    unitResponseSchema.extend({
      topics: z.array(topicResponseSchema),
    }),
  ),
})
export type SyllabusResponse = z.infer<typeof syllabusResponseSchema>
