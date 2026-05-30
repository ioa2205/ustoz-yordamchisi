import { z } from 'zod'

/** Query for `GET /admin/ops/queues/:name/jobs`. */
export const queueJobsQuerySchema = z.object({
  state: z.enum(['failed', 'active', 'delayed', 'completed', 'waiting']).default('failed'),
  limit: z.coerce.number().int().min(1).max(100).default(25),
})
export type QueueJobsQuery = z.infer<typeof queueJobsQuerySchema>

/** Query for `GET /admin/ops/db/slow-queries`. */
export const slowQueriesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
})
export type SlowQueriesQuery = z.infer<typeof slowQueriesQuerySchema>

/** Body for `DELETE /admin/ops/cache/keys` — a raw `*` is rejected. */
export const cacheDeleteSchema = z.object({
  pattern: z
    .string()
    .trim()
    .min(3)
    .max(200)
    .refine((p) => p !== '*' && p.includes(':') === true, {
      message: 'Pattern must be scoped (contain a `:`) and may not be a bare `*`',
    }),
})
export type CacheDeleteInput = z.infer<typeof cacheDeleteSchema>
