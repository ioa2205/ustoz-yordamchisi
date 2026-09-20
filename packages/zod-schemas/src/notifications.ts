import { z } from 'zod'

/**
 * Query-string boolean. `z.coerce.boolean()` cannot be used: it applies
 * `Boolean(value)`, so the string `'false'` parses to `true`. Copied rather
 * than shared — see the note in `academic.ts`.
 */
const queryBoolean = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0', ''])])
  .transform((value) => value === true || value === 'true' || value === '1' || value === '')


export const NOTIFICATION_TYPES = [
  'job_completed',
  'job_failed',
  'risk_changed',
  'intervention_suggested',
  'summary_ready',
  'system',
] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export const notificationPayloadSchema = z
  .object({
    href: z.string().min(1).max(500).optional(),
    queue: z.string().max(80).optional(),
    jobId: z.string().max(120).optional(),
    classroomId: z.string().max(120).optional(),
    studentId: z.string().max(120).optional(),
    riskLevel: z.string().max(40).optional(),
    sessionId: z.string().max(120).optional(),
  })
  .passthrough()
export type NotificationPayload = z.infer<typeof notificationPayloadSchema>

export const notificationItemSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  body: z.string().nullable(),
  payload: z.record(z.unknown()),
  readAt: z.string().nullable(),
  createdAt: z.string(),
})
export type NotificationItem = z.infer<typeof notificationItemSchema>

export const notificationListQuerySchema = z
  .object({
    cursor: z.string().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    unreadOnly: queryBoolean.optional(),
  })
  .strict()
export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>

export const notificationListResponseSchema = z.object({
  items: z.array(notificationItemSchema),
  nextCursor: z.string().nullable(),
  unreadCount: z.number().int().min(0),
})
export type NotificationListResponse = z.infer<typeof notificationListResponseSchema>
