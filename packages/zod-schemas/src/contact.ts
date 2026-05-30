import { z } from 'zod'

/**
 * Public contact form payload. Shared by the marketing contact form and the
 * backend `POST /api/v1/contact` DTO. The Turnstile token is transported in the
 * `cf-turnstile-token` header (not the body), so it is intentionally absent here.
 */
export const contactMessageSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(255),
  subject: z.string().trim().max(160).optional(),
  message: z.string().trim().min(10).max(5000),
})
export type ContactMessageInput = z.infer<typeof contactMessageSchema>
