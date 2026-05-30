import { Injectable, Logger } from '@nestjs/common'
import { EnvService } from '../../config/env.service.js'

interface TurnstileVerifyResponse {
  success: boolean
  'error-codes'?: string[]
}

/**
 * Verifies Cloudflare Turnstile tokens server-side. When `TURNSTILE_SECRET_KEY`
 * is unset (local dev / tests / CI), verification is skipped so the contact form
 * works without Cloudflare configured. In production the secret is present and
 * every token is checked against the siteverify endpoint.
 */
@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name)

  constructor(private readonly env: EnvService) {}

  async verify(token: string | undefined, remoteIp?: string): Promise<boolean> {
    const secret = this.env.get('TURNSTILE_SECRET_KEY')
    if (!secret) return true // not configured → skip
    if (!token) return false

    const body = new URLSearchParams({ secret, response: token })
    if (remoteIp) body.set('remoteip', remoteIp)

    try {
      const res = await fetch(this.env.get('TURNSTILE_VERIFY_URL'), {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body,
      })
      if (!res.ok) {
        this.logger.warn(`turnstile_http_${res.status}`)
        return false
      }
      const data = (await res.json()) as TurnstileVerifyResponse
      return data.success === true
    } catch (err) {
      this.logger.warn({ err }, 'turnstile_verify_error')
      return false
    }
  }
}
