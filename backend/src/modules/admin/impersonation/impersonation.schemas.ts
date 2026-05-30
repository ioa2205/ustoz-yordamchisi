import { z } from 'zod'

/** Body for `POST /admin/impersonation/start`. */
export const startImpersonationSchema = z.object({
  targetUserId: z.string().min(1),
  // A meaningful reason is mandatory — this is a sensitive, audited action.
  reason: z.string().trim().min(10).max(500),
})
export type StartImpersonationInput = z.infer<typeof startImpersonationSchema>
