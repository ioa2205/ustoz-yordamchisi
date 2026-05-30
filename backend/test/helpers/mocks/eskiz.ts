import type { TestingModuleBuilder } from '@nestjs/testing'
import { EskizClient } from '../../../src/modules/notifications/sms/eskiz.client.js'

export interface SentSms {
  to: string
  body: string
}

/**
 * Records SMS instead of calling Eskiz. Centralises the inline `vi.fn()`
 * override that `notifications/sms.e2e-spec.ts` used so any SMS-dependent spec
 * can assert what would have been sent.
 */
export class MockEskizClient {
  readonly sent: SentSms[] = []
  /** When set, `sendSms` rejects with this error (to exercise failure paths). */
  failWith: Error | null = null

  async sendSms(args: { to: string; body: string }): Promise<void> {
    if (this.failWith) throw this.failWith
    this.sent.push({ to: args.to, body: args.body })
  }

  get lastMessage(): SentSms | undefined {
    return this.sent.at(-1)
  }

  reset(): void {
    this.sent.length = 0
    this.failWith = null
  }
}

/** `createTestApp({ configure: withMockEskiz(mock) })`. */
export function withMockEskiz(mock: MockEskizClient = new MockEskizClient()) {
  return (builder: TestingModuleBuilder): TestingModuleBuilder =>
    builder.overrideProvider(EskizClient).useValue(mock as unknown as EskizClient)
}
