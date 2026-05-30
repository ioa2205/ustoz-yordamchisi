import { z } from 'zod'

export const aiCostsQuerySchema = z.object({
  range: z.string().regex(/^\d{1,3}d$/).default('30d'),
  groupBy: z.enum(['feature', 'model', 'user']).default('feature'),
})
export type AiCostsQuery = z.infer<typeof aiCostsQuerySchema>

export const topUsersQuerySchema = z.object({
  range: z.string().regex(/^\d{1,3}d$/).default('7d'),
  limit: z.coerce.number().int().min(1).max(200).default(50),
})
export type TopUsersQuery = z.infer<typeof topUsersQuerySchema>

export const budgetOverrideSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'),
  newBudgetUsd: z.number().nonnegative().max(100_000),
  reason: z.string().trim().min(1).max(500),
})
export type BudgetOverrideInput = z.infer<typeof budgetOverrideSchema>
