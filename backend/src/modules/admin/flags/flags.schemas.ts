import { z } from 'zod'
import { featureFlagCohortSchema } from '../../../common/feature-flag.service.js'

/** Body for `PATCH /admin/flags/:key`. */
export const updateFlagSchema = z
  .object({
    enabled: z.boolean().optional(),
    rolloutPercent: z.number().int().min(0).max(100).optional(),
    rolloutCohort: featureFlagCohortSchema.nullable().optional(),
    description: z.string().trim().min(1).max(500).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: 'At least one field must be provided',
  })
export type UpdateFlagInput = z.infer<typeof updateFlagSchema>

/** Body for `POST /admin/flags/:key/killswitch`. */
export const killswitchSchema = z.object({ enabled: z.boolean() })
export type KillswitchInput = z.infer<typeof killswitchSchema>
