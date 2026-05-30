import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type { Env } from './env.schema.js'

@Injectable()
export class EnvService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get<K extends keyof Env>(key: K): Env[K] {
    return this.config.get(key, { infer: true }) as Env[K]
  }

  get isProduction(): boolean {
    return this.get('NODE_ENV') === 'production'
  }

  get isDevelopment(): boolean {
    return this.get('NODE_ENV') === 'development'
  }

  get isTest(): boolean {
    return this.get('NODE_ENV') === 'test'
  }

  get corsOrigins(): string[] {
    const raw = this.get('CORS_ALLOWED_ORIGINS')
    if (raw && raw.trim().length > 0) {
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    }
    return [this.get('FRONTEND_PUBLIC_URL')]
  }

  get wsTokenSecret(): string {
    const configured = this.get('WS_TOKEN_SECRET')
    if (configured) return configured
    if (this.isProduction) {
      throw new Error('WS_TOKEN_SECRET is required in production')
    }
    return 'dev-ws-token-secret-do-not-use-in-production'
  }

  get swaggerEnabled(): boolean {
    const v = this.get('SWAGGER_ENABLED')
    if (typeof v === 'boolean') return v
    return !this.isProduction
  }
}
