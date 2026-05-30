import { DSRStatus } from '@prisma/client'
import { z } from 'zod'

/** Query for `GET /admin/gdpr/requests`. */
export const gdprRequestsQuerySchema = z.object({
  status: z
    .enum(['pending', 'in_progress', 'completed', 'cancelled', 'failed'])
    .transform((s) => s.toUpperCase() as DSRStatus)
    .optional(),
})
export type GdprRequestsQuery = z.infer<typeof gdprRequestsQuerySchema>
