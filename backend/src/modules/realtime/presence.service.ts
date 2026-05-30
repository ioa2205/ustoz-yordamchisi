import { Injectable } from '@nestjs/common'
import { RedisService } from '../../redis/redis.service.js'

export interface PresenceSnapshot {
  online: boolean
  lastSeen: string | null
  devices: Array<{ socketId: string; expiresAt: string }>
}

const DEVICE_TTL_SECONDS = 90

@Injectable()
export class PresenceService {
  constructor(private readonly redis: RedisService) {}

  async markConnected(userId: string, socketId: string): Promise<void> {
    const expiresAt = Date.now() + DEVICE_TTL_SECONDS * 1_000
    const key = this.devicesKey(userId)
    const pipeline = this.redis.client.multi()
    pipeline.zremrangebyscore(key, '-inf', Date.now())
    pipeline.zadd(key, expiresAt, socketId)
    pipeline.expire(key, DEVICE_TTL_SECONDS)
    pipeline.set(this.lastSeenKey(userId), String(Date.now()))
    await pipeline.exec()
  }

  async markDisconnected(userId: string, socketId: string): Promise<void> {
    const now = Date.now()
    const key = this.devicesKey(userId)
    const pipeline = this.redis.client.multi()
    pipeline.zrem(key, socketId)
    pipeline.zremrangebyscore(key, '-inf', now)
    pipeline.set(this.lastSeenKey(userId), String(now))
    await pipeline.exec()
  }

  async getPresence(userId: string): Promise<PresenceSnapshot> {
    const now = Date.now()
    const key = this.devicesKey(userId)
    await this.redis.client.zremrangebyscore(key, '-inf', now)
    const [rawDevices, rawLastSeen] = await Promise.all([
      this.redis.client.zrange(key, 0, -1, 'WITHSCORES'),
      this.redis.client.get(this.lastSeenKey(userId)),
    ])

    const devices: PresenceSnapshot['devices'] = []
    for (let i = 0; i < rawDevices.length; i += 2) {
      const socketId = rawDevices[i]
      const score = Number(rawDevices[i + 1])
      if (!socketId || !Number.isFinite(score)) continue
      devices.push({ socketId, expiresAt: new Date(score).toISOString() })
    }

    return {
      online: devices.length > 0,
      lastSeen: rawLastSeen ? new Date(Number(rawLastSeen)).toISOString() : null,
      devices,
    }
  }

  private devicesKey(userId: string): string {
    return `user:${userId}:devices`
  }

  private lastSeenKey(userId: string): string {
    return `user:${userId}:lastSeen`
  }
}
