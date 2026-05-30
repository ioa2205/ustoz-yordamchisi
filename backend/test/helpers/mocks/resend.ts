/**
 * Mock for the `resend` SDK.
 *
 * `EmailService.deliver` only constructs `new Resend(apiKey)` on the production
 * path; under test (`NODE_ENV=test`) it sends through nodemailer → MailHog. Use
 * this mock when a spec forces the production branch (e.g. by stubbing
 * `env.isProduction`) and wants to assert the dispatched payload without making
 * a network call.
 *
 * Usage — the `vi.mock` factory and the imported `MockResend` are both hoisted
 * by Vitest, so referencing it inside the factory is safe:
 *
 * ```ts
 * import { MockResend, resendSent, resetResendMock } from '../helpers/mocks/resend.js'
 * vi.mock('resend', () => ({ Resend: MockResend }))
 * beforeEach(resetResendMock)
 * // ...assert on resendSent
 * ```
 */

export interface SentEmail {
  from: string
  to: string | string[]
  subject: string
  html?: string
  text?: string
}

/** Every payload passed to `resend.emails.send`, in order. */
export const resendSent: SentEmail[] = []

export class MockResend {
  // Signature-compatible with `new Resend(apiKey)`.
  constructor(_apiKey?: string) {}

  emails = {
    send: async (msg: SentEmail): Promise<{ data: { id: string }; error: null }> => {
      resendSent.push(msg)
      return { data: { id: `mock-resend-${resendSent.length}` }, error: null }
    },
  }
}

export function resetResendMock(): void {
  resendSent.length = 0
}
