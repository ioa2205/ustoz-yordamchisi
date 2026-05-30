import { z } from 'zod'

const booleanString = z
  .union([z.literal('true'), z.literal('false')])
  .transform((v) => v === 'true')

/** Shared filter fields for audit search + export. */
const auditFilterShape = {
  adminId: z.string().min(1).optional(),
  // Exact action key, or a prefix ending with `*` (e.g. `user.*`).
  action: z.string().min(1).max(120).optional(),
  targetType: z.string().min(1).max(80).optional(),
  targetId: z.string().min(1).optional(),
  impersonating: booleanString.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  q: z.string().trim().min(1).max(200).optional(),
} as const

/** Query for `GET /admin/audit`. */
export const auditSearchQuerySchema = z.object({
  ...auditFilterShape,
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
})
export type AuditSearchQuery = z.infer<typeof auditSearchQuerySchema>

/** Body for `POST /admin/audit/exports`. */
export const auditExportSchema = z.object({
  filter: z.object(auditFilterShape).optional(),
})
export type AuditExportInput = z.infer<typeof auditExportSchema>
export type AuditFilter = z.infer<z.ZodObject<typeof auditFilterShape>>
