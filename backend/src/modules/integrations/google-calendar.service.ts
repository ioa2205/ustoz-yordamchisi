import { Injectable, Logger } from '@nestjs/common'
import { randomBytes } from 'node:crypto'
import { OAuth2Client } from 'google-auth-library'
import { IntegrationProvider, type UserIntegration } from '@prisma/client'
import type { IntegrationResponse } from '@app/zod-schemas/users'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { EnvService } from '../../config/env.service.js'
import { RedisService } from '../../redis/redis.service.js'
import { PrismaService } from '../../prisma/prisma.service.js'
import { SyncGoogleCalendarProducer } from '../jobs/producers/sync-google-calendar.producer.js'
import { encryptTokens } from '../../../prisma/encryption.js'

const STATE_TTL_SECONDS = 10 * 60
const STATE_PREFIX = 'oauth:gcal:state:'
const PROVIDER = IntegrationProvider.GOOGLE_CALENDAR

/**
 * Read-only calendar access plus the account email so the UI can show *which*
 * Google account is linked. `access_type: offline` + `prompt: consent` forces
 * Google to mint a refresh token every time, so a re-connect never silently
 * drops it.
 */
const CALENDAR_SCOPES = [
  'openid',
  'email',
  'https://www.googleapis.com/auth/calendar.readonly',
]

export interface GoogleCalendarStatus {
  configured: boolean
  connected: boolean
  integration: IntegrationResponse | null
}

@Injectable()
export class GoogleCalendarService {
  private readonly logger = new Logger(GoogleCalendarService.name)

  constructor(
    private readonly env: EnvService,
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
    private readonly syncProducer: SyncGoogleCalendarProducer,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.env.get('GOOGLE_CLIENT_ID') && this.env.get('GOOGLE_CLIENT_SECRET'))
  }

  private redirectUri(): string {
    const configured = this.env.get('GOOGLE_CALENDAR_REDIRECT_URI')
    if (configured) return configured
    const base = this.env.get('BACKEND_PUBLIC_URL').replace(/\/$/, '')
    return `${base}/api/v1/integrations/google-calendar/callback`
  }

  private requireClient(): OAuth2Client {
    const clientId = this.env.get('GOOGLE_CLIENT_ID')
    const clientSecret = this.env.get('GOOGLE_CLIENT_SECRET')
    if (!clientId || !clientSecret) {
      throw new BusinessException({
        status: 503,
        code: ErrorCodes.GOOGLE_OAUTH_NOT_CONFIGURED,
        message: 'Google OAuth is not configured on this deployment',
      })
    }
    return new OAuth2Client({ clientId, clientSecret, redirectUri: this.redirectUri() })
  }

  async getAuthUrl(userId: string): Promise<{ authUrl: string }> {
    const client = this.requireClient()
    const state = randomBytes(24).toString('base64url')
    await this.redis.setJson(`${STATE_PREFIX}${state}`, { userId }, STATE_TTL_SECONDS)
    const authUrl = client.generateAuthUrl({
      access_type: 'offline',
      scope: CALENDAR_SCOPES,
      state,
      prompt: 'consent',
      include_granted_scopes: true,
    })
    return { authUrl }
  }

  /** Returns the userId the OAuth flow belonged to so the controller can log/audit. */
  async handleCallback(code: string, state: string): Promise<{ userId: string }> {
    const key = `${STATE_PREFIX}${state}`
    const stored = await this.redis.getJson<{ userId: string }>(key)
    if (!stored?.userId) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.OAUTH_STATE_INVALID,
        message: 'OAuth state is invalid or expired',
      })
    }
    await this.redis.del(key)

    const client = this.requireClient()
    const { tokens } = await client.getToken(code)
    if (!tokens.access_token) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.BUSINESS_RULE_VIOLATION,
        message: 'Google did not return an access token',
      })
    }
    const email = decodeEmailFromIdToken(tokens.id_token ?? null)
    const encrypted = encryptTokens(tokens)

    await this.prisma.userIntegration.upsert({
      where: { userId_provider: { userId: stored.userId, provider: PROVIDER } },
      create: {
        userId: stored.userId,
        provider: PROVIDER,
        externalId: email,
        encryptedTokens: encrypted,
        metadata: { scope: tokens.scope ?? CALENDAR_SCOPES.join(' ') },
        isConnected: true,
      },
      update: {
        externalId: email,
        encryptedTokens: encrypted,
        metadata: { scope: tokens.scope ?? CALENDAR_SCOPES.join(' ') },
        isConnected: true,
      },
    })
    this.logger.log({ userId: stored.userId }, 'google_calendar_connected')
    return { userId: stored.userId }
  }

  async getStatus(userId: string): Promise<GoogleCalendarStatus> {
    const row = await this.prisma.userIntegration.findUnique({
      where: { userId_provider: { userId, provider: PROVIDER } },
    })
    return {
      configured: this.isConfigured(),
      connected: Boolean(row?.isConnected),
      integration: row ? serializeIntegration(row) : null,
    }
  }

  async disconnect(userId: string): Promise<void> {
    await this.prisma.userIntegration.deleteMany({ where: { userId, provider: PROVIDER } })
  }

  async sync(userId: string): Promise<{ jobId: string }> {
    const row = await this.prisma.userIntegration.findUnique({
      where: { userId_provider: { userId, provider: PROVIDER } },
    })
    if (!row || !row.isConnected) {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.CONFLICT,
        message: 'Google Calendar is not connected',
      })
    }
    const jobId = await this.syncProducer.enqueue({ userId, calendarId: 'primary' })
    return { jobId }
  }
}

function serializeIntegration(row: UserIntegration): IntegrationResponse {
  return {
    id: row.id,
    provider: row.provider as IntegrationResponse['provider'],
    externalId: row.externalId,
    isConnected: row.isConnected,
    lastSyncAt: row.lastSyncAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

/** Best-effort: pull the `email` claim out of an unverified Google ID token. */
function decodeEmailFromIdToken(idToken: string | null): string | null {
  if (!idToken) return null
  const parts = idToken.split('.')
  if (parts.length < 2) return null
  try {
    const payload = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8')) as {
      email?: unknown
    }
    return typeof payload.email === 'string' ? payload.email : null
  } catch {
    return null
  }
}
