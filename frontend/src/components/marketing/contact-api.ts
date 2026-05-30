import type { ContactMessageInput } from '@app/zod-schemas/contact'
import { env } from '@/lib/env'
import { toApiError } from '@/lib/api/error'

/**
 * POST the contact form to the backend. Uses a plain fetch (not the typed
 * openapi-fetch client) because the `/contact` endpoint isn't in the generated
 * API types yet — it ships with the backend module in the next milestone. The
 * Turnstile token rides in the `cf-turnstile-token` header per the contract.
 */
export async function submitContactMessage(
  input: ContactMessageInput,
  turnstileToken?: string,
): Promise<void> {
  const res = await fetch(`${env.apiBaseUrl()}/contact`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(turnstileToken ? { 'cf-turnstile-token': turnstileToken } : {}),
    },
    body: JSON.stringify(input),
  })

  if (!res.ok) {
    let body: unknown = null
    try {
      body = await res.json()
    } catch {
      body = null
    }
    throw toApiError(res.status, body)
  }
}
