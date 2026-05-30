import { Injectable } from '@nestjs/common'
import { createHash, randomBytes } from 'node:crypto'
import { ulid } from 'ulid'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import { EnvService } from '../../../config/env.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import { RefreshTokenRepository } from '../repositories/refresh-token.repository.js'
import { SessionService } from './session.service.js'

const REFRESH_BYTES = 32
const REFRESH_REDIS_PREFIX = 'refresh:'

export interface IssuedRefreshToken {
  raw: string
  tokenHash: string
  family: string
  expiresAt: Date
  sessionId: string
  userId: string
}

interface RefreshRedisEntry {
  userId: string
  sessionId: string
  family: string
}

/**
 * Refresh-token lifecycle.
 *
 * - issue: mints a new opaque random token, stores SHA-256 in DB + Redis.
 * - rotate: presented token must exist, not be revoked, not be expired. On
 *   success, mints a replacement, marks the old token rotated and revoked,
 *   links via `replacedById`.
 * - reuse detection: if `rotate` is presented a token that's already revoked
 *   AND has a `replacedById`, that's a replay — revoke the entire family and
 *   throw `REFRESH_TOKEN_REUSED`. The replay-detection logic is the single
 *   load-bearing security control for refresh tokens.
 */
@Injectable()
export class RefreshTokenService {
  constructor(
    private readonly repo: RefreshTokenRepository,
    private readonly redis: RedisService,
    private readonly env: EnvService,
    private readonly sessions: SessionService,
  ) {}

  private get ttlSeconds(): number {
    return this.env.get('JWT_REFRESH_TTL_DAYS') * 24 * 60 * 60
  }

  async issue(input: {
    userId: string
    sessionId: string
    family?: string
  }): Promise<IssuedRefreshToken> {
    const raw = randomBytes(REFRESH_BYTES).toString('base64url')
    const tokenHash = this.hash(raw)
    const family = input.family ?? ulid()
    const expiresAt = new Date(Date.now() + this.ttlSeconds * 1000)

    await this.repo.create({
      userId: input.userId,
      sessionId: input.sessionId,
      tokenHash,
      family,
      expiresAt,
    })
    const entry: RefreshRedisEntry = {
      userId: input.userId,
      sessionId: input.sessionId,
      family,
    }
    await this.redis.setJson(this.key(tokenHash), entry, this.ttlSeconds)

    return { raw, tokenHash, family, expiresAt, sessionId: input.sessionId, userId: input.userId }
  }

  async rotate(presentedRaw: string): Promise<IssuedRefreshToken> {
    const tokenHash = this.hash(presentedRaw)
    const row = await this.repo.findByHash(tokenHash)
    if (!row) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.REFRESH_TOKEN_INVALID,
        message: 'Refresh token is invalid',
      })
    }
    if (row.expiresAt.getTime() <= Date.now()) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.REFRESH_TOKEN_EXPIRED,
        message: 'Refresh token expired',
      })
    }
    if (row.revokedAt) {
      // Reuse detection: a revoked token presented again ⇒ replay. Burn the
      // family and the session.
      await this.repo.revokeFamily(row.family)
      if (row.sessionId) await this.sessions.revoke(row.sessionId)
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.REFRESH_TOKEN_REUSED,
        message: 'Refresh token reuse detected; family revoked',
      })
    }
    if (!row.sessionId) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.REFRESH_TOKEN_INVALID,
        message: 'Refresh token has no session',
      })
    }

    const sessionId = row.sessionId
    const issued = await this.issue({
      userId: row.userId,
      sessionId,
      family: row.family,
    })

    // Mark old as rotated; revoke its Redis key. Look up the new DB row by
    // hash to record `replacedById`.
    const replacement = await this.repo.findByHash(issued.tokenHash)
    if (replacement) {
      await this.repo.markRotated(row.id, replacement.id)
    }
    await this.redis.del(this.key(tokenHash))
    await this.sessions.touch(sessionId)

    return issued
  }

  async revoke(presentedRaw: string): Promise<void> {
    const tokenHash = this.hash(presentedRaw)
    await Promise.all([
      this.repo.revokeByHash(tokenHash),
      this.redis.del(this.key(tokenHash)),
    ])
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.repo.revokeAllForUser(userId)
  }

  private key(tokenHash: string): string {
    return `${REFRESH_REDIS_PREFIX}${tokenHash}`
  }

  private hash(raw: string): string {
    return createHash('sha256').update(raw).digest('hex')
  }
}
