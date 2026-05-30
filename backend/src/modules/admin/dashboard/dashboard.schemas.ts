import { z } from 'zod'

export const TREND_METRICS = [
  'dau',
  'wau',
  'mau',
  'signups',
  'aiCostUsd',
  'aiCalls',
  'errors',
  'p95Ms',
  'activeClassrooms',
] as const

/** Query for `GET /admin/dashboard/trends`. */
export const trendsQuerySchema = z.object({
  metric: z.enum(TREND_METRICS),
  range: z
    .string()
    .regex(/^\d{1,3}d$/, 'range must look like "30d"')
    .default('30d'),
})
export type TrendsQuery = z.infer<typeof trendsQuerySchema>
