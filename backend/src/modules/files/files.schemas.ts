import { z } from 'zod'

export const uploadKinds = [
  'lesson-image',
  'resource',
  'avatar',
  'scribe-chunk',
  'presentation-image',
  'quiz-scan',
] as const

export type UploadKind = (typeof uploadKinds)[number]

export const uploadUrlSchema = z.object({
  kind: z.enum(uploadKinds),
  contentType: z.string().min(1).max(100),
  sizeBytes: z.number().int().positive(),
  lessonId: z.string().optional(),
  sessionId: z.string().optional(),
  sequence: z.number().int().nonnegative().optional(),
})

export type UploadUrlInput = z.infer<typeof uploadUrlSchema>

export const uploadedSchema = z.object({
  key: z.string().min(1).max(1024),
  sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
})

export type UploadedInput = z.infer<typeof uploadedSchema>

export const localUploadBodySchema = z.union([z.instanceof(Buffer), z.string()])

export const scannedSchema = z.object({
  status: z.enum(['OK', 'INFECTED']).default('OK'),
  scanner: z.string().min(1).max(100).optional(),
})

export type ScannedInput = z.infer<typeof scannedSchema>
