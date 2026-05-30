import { z } from 'zod'

/** Query-string boolean (`?unread=true`). Absent → undefined (no filter). */
const boolParam = z
  .union([z.literal('true'), z.literal('false'), z.literal('1'), z.literal('0')])
  .transform((v) => v === 'true' || v === '1')

export const contactMessagesQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  unread: boolParam.optional(),
})
export type ContactMessagesQuery = z.infer<typeof contactMessagesQuerySchema>

/**
 * Admin-facing view of a contact message. The stored column is `body`; the API
 * exposes it as `message` to match the public submission schema.
 */
export interface AdminContactMessage {
  id: number
  name: string
  email: string
  subject: string | null
  message: string
  read: boolean
  createdAt: string
}

export interface AdminContactMessageList {
  data: AdminContactMessage[]
  pageInfo: { nextCursor: string | null }
}
