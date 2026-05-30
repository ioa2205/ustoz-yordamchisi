import { Injectable } from '@nestjs/common'
import { EnvService } from '../../../config/env.service.js'
import { RedisService } from '../../../redis/redis.service.js'

const TOKEN_TTL_SECONDS = 25 * 24 * 60 * 60

@Injectable()
export class EskizClient {
  constructor(
    private readonly env: EnvService,
    private readonly redis: RedisService,
  ) {}

  async sendSms(args: { to: string; body: string }): Promise<void> {
    const phone = normalizePhone(args.to)
    const token = await this.getToken()
    const response = await fetch(`${this.env.get('ESKIZ_BASE_URL')}/message/sms/send`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        mobile_phone: phone,
        message: args.body,
        from: '4546',
      }),
    })
    if (!response.ok) {
      throw new Error(`Eskiz send failed: ${response.status}`)
    }
  }

  private async getToken(): Promise<string> {
    const cached = await this.redis.client.get('eskiz:token')
    if (cached) return cached
    const email = this.env.get('ESKIZ_EMAIL')
    const password = this.env.get('ESKIZ_PASSWORD')
    if (!email || !password) throw new Error('Eskiz credentials are not configured')
    const response = await fetch(`${this.env.get('ESKIZ_BASE_URL')}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    if (!response.ok) throw new Error(`Eskiz auth failed: ${response.status}`)
    const data = (await response.json()) as { data?: { token?: string } }
    const token = data.data?.token
    if (!token) throw new Error('Eskiz auth response did not include token')
    await this.redis.client.set('eskiz:token', token, 'EX', TOKEN_TTL_SECONDS)
    return token
  }
}

export function normalizePhone(phone: string): string {
  const normalized = phone.replace(/[\s()-]/g, '').replace(/^\+/, '')
  if (!/^998\d{9}$/.test(normalized)) {
    throw new Error('Eskiz phone numbers must use 998XXXXXXXXX format')
  }
  return normalized
}
