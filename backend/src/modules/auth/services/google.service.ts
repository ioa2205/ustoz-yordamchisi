import { Injectable, Logger } from '@nestjs/common'
import { randomBytes } from 'node:crypto'
import { OAuth2Client, type TokenPayload } from 'google-auth-library'
import { AuthProvider } from '@prisma/client'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import { EnvService } from '../../../config/env.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import { UserRepository, type UserWithProfile } from '../repositories/user.repository.js'
import { AuthService, type AuthBundle, type LoginContext } from '../auth.service.js'

const STATE_TTL_SECONDS = 10 * 60
const STATE_PREFIX = 'oauth:google:state:'

interface GoogleCallbackResult {
  bundle: AuthBundle
  isNewUser: boolean
}

@Injectable()
export class GoogleAuthService {
  private readonly logger = new Logger(GoogleAuthService.name)

  constructor(
    private readonly env: EnvService,
    private readonly redis: RedisService,
    private readonly users: UserRepository,
    private readonly auth: AuthService,
  ) {}

  isConfigured(): boolean {
    return Boolean(
      this.env.get('GOOGLE_CLIENT_ID') &&
        this.env.get('GOOGLE_CLIENT_SECRET') &&
        this.env.get('GOOGLE_OAUTH_REDIRECT_URI'),
    )
  }

  private requireClient(): OAuth2Client {
    const clientId = this.env.get('GOOGLE_CLIENT_ID')
    const clientSecret = this.env.get('GOOGLE_CLIENT_SECRET')
    const redirectUri = this.env.get('GOOGLE_OAUTH_REDIRECT_URI')
    if (!clientId || !clientSecret || !redirectUri) {
      throw new BusinessException({
        status: 503,
        code: ErrorCodes.GOOGLE_OAUTH_NOT_CONFIGURED,
        message: 'Google OAuth is not configured on this deployment',
      })
    }
    return new OAuth2Client({ clientId, clientSecret, redirectUri })
  }

  async getAuthUrl(): Promise<{ authUrl: string; state: string }> {
    const client = this.requireClient()
    const state = randomBytes(24).toString('base64url')
    await this.redis.setJson(`${STATE_PREFIX}${state}`, { createdAt: Date.now() }, STATE_TTL_SECONDS)
    const authUrl = client.generateAuthUrl({
      access_type: 'online',
      scope: ['openid', 'email', 'profile'],
      state,
      prompt: 'select_account',
    })
    return { authUrl, state }
  }

  async handleCallback(input: {
    code: string
    state: string
    context?: LoginContext
  }): Promise<GoogleCallbackResult> {
    const key = `${STATE_PREFIX}${input.state}`
    const stored = await this.redis.getJson<{ createdAt: number }>(key)
    if (!stored) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.OAUTH_STATE_INVALID,
        message: 'OAuth state is invalid or expired',
      })
    }
    await this.redis.del(key)

    const client = this.requireClient()
    const { tokens } = await client.getToken(input.code)
    if (!tokens.id_token) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.BUSINESS_RULE_VIOLATION,
        message: 'Google did not return an ID token',
      })
    }
    const payload = await this.verifyIdTokenWithClient(client, tokens.id_token)
    return this.upsertAndIssue(payload, input.context ?? {})
  }

  /** Mobile path: client passes Google ID token directly. */
  async loginWithIdToken(idToken: string, context?: LoginContext): Promise<GoogleCallbackResult> {
    const client = this.requireClient()
    const payload = await this.verifyIdTokenWithClient(client, idToken)
    return this.upsertAndIssue(payload, context ?? {})
  }

  private async verifyIdTokenWithClient(client: OAuth2Client, idToken: string): Promise<TokenPayload> {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: this.env.get('GOOGLE_CLIENT_ID') as string,
    })
    const payload = ticket.getPayload()
    if (!payload || !payload.sub || !payload.email) {
      throw new BusinessException({
        status: 400,
        code: ErrorCodes.BUSINESS_RULE_VIOLATION,
        message: 'Invalid Google ID token',
      })
    }
    return payload
  }

  private async upsertAndIssue(
    payload: TokenPayload,
    context: LoginContext,
  ): Promise<GoogleCallbackResult> {
    const googleId = payload.sub!
    const email = payload.email!.toLowerCase()
    const fullName = payload.name ?? email

    let user = await this.users.findByGoogleId(googleId)
    let isNewUser = false
    if (!user) {
      const byEmail = await this.users.findByEmail(email)
      if (byEmail) {
        if (!byEmail.emailVerifiedAt) {
          // Block silent account takeover via unverified email collision.
          throw new BusinessException({
            status: 409,
            code: ErrorCodes.EMAIL_CONFLICT,
            message: 'An account exists with this email but is not verified',
          })
        }
        user = await this.users.setGoogleLink(byEmail.id, googleId)
      } else {
        user = await this.users.createWithProfile({
          email,
          passwordHash: null,
          googleId,
          authProvider: AuthProvider.GOOGLE,
          fullName,
          emailVerifiedAt: payload.email_verified ? new Date() : null,
        })
        isNewUser = true
      }
    }

    const bundle = await this.auth.issueTokenBundle(user as UserWithProfile, context)
    return { bundle, isNewUser }
  }
}
