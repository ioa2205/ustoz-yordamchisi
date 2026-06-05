import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { createHash } from 'node:crypto'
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
      const origins = raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      this.assertCorsOrigins(origins)
      return origins
    }
    const origins = [this.get('FRONTEND_PUBLIC_URL')]
    this.assertCorsOrigins(origins)
    return origins
  }

  get wsTokenSecrets(): string[] {
    const configured = this.get('WS_TOKEN_SECRET')
    const previous = this.get('WS_TOKEN_SECRET_PREVIOUS')
    if (configured) return [configured, previous].filter((value): value is string => Boolean(value))
    if (this.isProduction) {
      throw new Error('WS_TOKEN_SECRET is required in production')
    }
    return ['dev-ws-token-secret-do-not-use-in-production']
  }

  get wsTokenSecret(): string {
    return this.wsTokenSecrets[0]!
  }

  get wsTokenKeyId(): string {
    return keyId(this.wsTokenSecret)
  }

  get jwtAccessKeyId(): string {
    return keyId(this.get('JWT_ACCESS_SECRET'))
  }

  jwtAccessSecretForToken(rawToken: string): string {
    const active = this.get('JWT_ACCESS_SECRET')
    const previous = this.get('JWT_ACCESS_SECRET_PREVIOUS')
    const kid = readJwtKeyId(rawToken)
    if (kid === keyId(active)) return active
    if (previous && (!kid || kid === keyId(previous))) return previous
    if (!kid) return active
    throw new Error('Unknown JWT signing key')
  }

  get swaggerEnabled(): boolean {
    if (this.isProduction) return false
    const v = this.get('SWAGGER_ENABLED')
    if (typeof v === 'boolean') return v
    return true
  }

  private assertCorsOrigins(origins: string[]): void {
    if (origins.includes('*')) {
      throw new Error('CORS_ALLOWED_ORIGINS must never contain "*"')
    }
  }
}

function keyId(secret: string): string {
  return createHash('sha256').update(secret).digest('hex').slice(0, 16)
}

function readJwtKeyId(rawToken: string): string | undefined {
  try {
    const encoded = rawToken.split('.')[0]
    if (!encoded) return undefined
    const header = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      kid?: unknown
    }
    return typeof header.kid === 'string' ? header.kid : undefined
  } catch {
    return undefined
  }
}
