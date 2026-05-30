import { z } from 'zod'

export const listSessionsSchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  classroomId: z.string().min(1).optional(),
})

export const createSessionSchema = z.object({
  classroomId: z.string().min(1).optional(),
  linkedLessonPlanId: z.string().min(1).optional(),
  consentVersion: z.string().min(1),
})

export const updateSessionSchema = z.object({
  linkedLessonPlanId: z.string().min(1).nullable().optional(),
  title: z.string().trim().min(1).max(160).nullable().optional(),
})

export const createConsentsSchema = z.object({
  studentIds: z.array(z.string().min(1)).max(100).optional(),
  teacherConsent: z.literal(true),
  ipAddress: z.string().min(1).max(128),
  userAgent: z.string().min(1).max(512),
})

export const createBookmarkSchema = z.object({
  atSeconds: z.coerce.number().nonnegative(),
  note: z.string().trim().max(500).optional(),
})

export const transcriptQuerySchema = z.object({
  since: z.coerce.number().int().min(0).optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
})

export type ListSessionsInput = z.infer<typeof listSessionsSchema>
export type CreateSessionInput = z.infer<typeof createSessionSchema>
export type UpdateSessionInput = z.infer<typeof updateSessionSchema>
export type CreateConsentsInput = z.infer<typeof createConsentsSchema>
export type CreateBookmarkInput = z.infer<typeof createBookmarkSchema>
export type TranscriptQueryInput = z.infer<typeof transcriptQuerySchema>
