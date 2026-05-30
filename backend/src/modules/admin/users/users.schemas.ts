import { IntegrationProvider, Role, UserStatus } from '@prisma/client'
import { z } from 'zod'

/** Filters for `GET /admin/users`. */
export const userListQuerySchema = z.object({
  q: z.string().trim().min(1).max(200).optional(),
  role: z.nativeEnum(Role).optional(),
  status: z.nativeEnum(UserStatus).optional(),
  signupAfter: z.coerce.date().optional(),
  signupBefore: z.coerce.date().optional(),
  lastActiveAfter: z.coerce.date().optional(),
  lastActiveBefore: z.coerce.date().optional(),
  hasIntegration: z.nativeEnum(IntegrationProvider).optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
})
export type UserListQuery = z.infer<typeof userListQuerySchema>

/** Body for `PATCH /admin/users/:id`. */
export const updateUserSchema = z
  .object({
    fullName: z.string().trim().min(1).max(200).optional(),
    role: z.nativeEnum(Role).optional(),
    status: z
      .enum([UserStatus.ACTIVE, UserStatus.SUSPENDED, UserStatus.DEACTIVATED])
      .optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: 'At least one field must be provided',
  })
export type UpdateUserInput = z.infer<typeof updateUserSchema>

/** Body for suspend / bulk — a human-readable reason is mandatory. */
export const reasonSchema = z.object({
  reason: z.string().trim().min(1).max(500),
})
export type ReasonInput = z.infer<typeof reasonSchema>

/** Query for `GET /admin/users/:id/timeline`. */
export const timelineQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
})
export type TimelineQuery = z.infer<typeof timelineQuerySchema>

/** Body for `POST /admin/users/bulk`. */
export const bulkUserActionSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(10_000),
  action: z.enum(['suspend', 'unsuspend', 'force_logout']),
  reason: z.string().trim().min(1).max(500),
})
export type BulkUserActionInput = z.infer<typeof bulkUserActionSchema>
