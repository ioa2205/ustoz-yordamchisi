import { z } from 'zod'

/** Body for `PATCH /admin/permissions/roles/:role` — replaces the whole set. */
export const updateRolePermissionsSchema = z.object({
  permissionKeys: z.array(z.string().min(1).max(120)).max(200),
})
export type UpdateRolePermissionsInput = z.infer<typeof updateRolePermissionsSchema>

/** Body for `POST /admin/permissions/grants` — a time-limited break-glass grant. */
export const createGrantSchema = z.object({
  granteeId: z.string().min(1),
  permissionKey: z.string().min(1).max(120),
  expiresAt: z.coerce.date(),
  reason: z.string().trim().min(1).max(500),
})
export type CreateGrantInput = z.infer<typeof createGrantSchema>
