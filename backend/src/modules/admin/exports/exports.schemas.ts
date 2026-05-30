import { z } from 'zod'

/** Body for `POST /admin/exports/users` — `filter` mirrors the user search filter. */
export const userExportSchema = z.object({
  filter: z.record(z.unknown()).optional(),
})
export type UserExportInput = z.infer<typeof userExportSchema>

/** Body for `POST /admin/exports/ai-usage` — `filter` by feature / user / range. */
export const aiUsageExportSchema = z.object({
  filter: z.record(z.unknown()).optional(),
})
export type AiUsageExportInput = z.infer<typeof aiUsageExportSchema>
