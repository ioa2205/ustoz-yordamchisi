import { Injectable } from '@nestjs/common'
import type { Session } from '@prisma/client'
import { ulid } from 'ulid'
import { EnvService } from '../../../config/env.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import { SessionRepository } from '../repositories/session.repository.js'

export const SESSION_KEY_PREFIX = 'sess:'

/** A Postgres session row tagged with current Redis liveness. */
export type SessionWithLiveness = Session & { live: boolean }

export interface SessionData {
  userId: string
  createdAt: number
  lastSeenAt: number
  userAgent?: string
  ipAddress?: string
}

/**
 * Session lives in both Redis (hot path; `sess:<id>` with sliding TTL) and
 * Postgres (audit row). The Redis entry is the source of truth for "is this
 * session live?" — JwtStrategy reads it on every request.
 */
@Injectable()
export class SessionService {
  constructor(
    private readonly redis: RedisService,
    private readonly repo: SessionRepository,
    private readonly env: EnvService,
  ) {}

  get ttlSeconds(): number {
    return this.env.get('JWT_REFRESH_TTL_DAYS') * 24 * 60 * 60
  }

  async create(input: {
    userId: string
    userAgent?: string | null
    ipAddress?: string | null
  }): Promise<{ id: string }> {
    const id = ulid()
    const now = Date.now()
    await this.repo.create({
      id,
      userId: input.userId,
      userAgent: input.userAgent ?? null,
      ipAddress: input.ipAddress ?? null,
    })
    const data: SessionData = {
      userId: input.userId,
      createdAt: now,
      lastSeenAt: now,
      ...(input.userAgent ? { userAgent: input.userAgent } : {}),
      ...(input.ipAddress ? { ipAddress: input.ipAddress } : {}),
    }
    await this.redis.setJson(this.key(id), data, this.ttlSeconds)
    return { id }
  }

  async get(sessionId: string): Promise<SessionData | null> {
    return this.redis.getJson<SessionData>(this.key(sessionId))
  }

  async touch(sessionId: string): Promise<void> {
    const current = await this.get(sessionId)
    if (!current) return
    current.lastSeenAt = Date.now()
    // SET XX: only refresh the entry if the key still exists. Without this,
    // a concurrent `revoke()` racing with a stale `touch()` from another
    // request could re-create the session after deletion.
    await this.redis.client.set(
      this.key(sessionId),
      JSON.stringify(current),
      'EX',
      this.ttlSeconds,
      'XX',
    )
    // Finish before the request releases its idle lease. A late DB touch must
    // not reopen the pool after suspension has completed.
    await this.repo.touch(sessionId).catch(() => undefined)
  }

  async revoke(sessionId: string): Promise<void> {
    await Promise.all([
      this.redis.del(this.key(sessionId)),
      this.repo.revoke(sessionId),
    ])
  }

  async revokeAllForUser(userId: string): Promise<void> {
    // Fetch live session ids first, then delete each Redis key AND revoke the
    // Postgres row. JwtStrategy authorizes off the Redis entry, so purging it
    // is what makes already-issued access tokens stop working immediately.
    const ids = await this.repo.findLiveIds(userId)
    await Promise.all(ids.map((id) => this.redis.del(this.key(id))))
    await this.repo.revokeAllForUser(userId)
  }

  /**
   * All sessions for a user (revoked included), each tagged with `live` — true
   * when the Postgres row is not revoked AND the Redis session key still
   * exists. Admin session inspector (`GET /admin/users/:id/sessions`).
   */
  async listForUser(userId: string): Promise<Array<SessionWithLiveness>> {
    const rows = await this.repo.findAllForUser(userId)
    const redis = await Promise.all(rows.map((row) => this.get(row.id)))
    return rows.map((row, i) => ({
      ...row,
      live: row.revokedAt === null && redis[i] !== null,
    }))
  }

  private key(sessionId: string): string {
    return `${SESSION_KEY_PREFIX}${sessionId}`
  }
}
