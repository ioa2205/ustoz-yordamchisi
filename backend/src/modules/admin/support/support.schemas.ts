import { z } from 'zod'

// ─── Internal user notes ────────────────────────────────────────────────────

export const createNoteSchema = z.object({
  body: z.string().trim().min(1).max(5000),
  isPinned: z.boolean().default(false),
})
export type CreateNoteInput = z.infer<typeof createNoteSchema>

export const updateNoteSchema = z
  .object({
    body: z.string().trim().min(1).max(5000).optional(),
    isPinned: z.boolean().optional(),
  })
  .refine((v) => v.body !== undefined || v.isPinned !== undefined, {
    message: 'At least one field must be provided',
  })
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>

// ─── Saved segment views ────────────────────────────────────────────────────

export const savedViewsQuerySchema = z.object({
  kind: z.string().min(1).max(80).optional(),
})
export type SavedViewsQuery = z.infer<typeof savedViewsQuerySchema>

export const createSavedViewSchema = z.object({
  kind: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(200),
  filterJson: z.record(z.unknown()),
  isShared: z.boolean().default(false),
})
export type CreateSavedViewInput = z.infer<typeof createSavedViewSchema>

export const updateSavedViewSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    filterJson: z.record(z.unknown()).optional(),
    isShared: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: 'At least one field must be provided',
  })
export type UpdateSavedViewInput = z.infer<typeof updateSavedViewSchema>
