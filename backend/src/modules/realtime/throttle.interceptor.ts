import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common'
import { EMPTY, type Observable } from 'rxjs'
import type { Socket } from 'socket.io'
import { RedisService } from '../../redis/redis.service.js'
import type { RealtimeSocketData } from './realtime.types.js'

interface SocketRateLimit {
  limit: number
  windowMs: number
}

const DEFAULT_LIMIT: SocketRateLimit = { limit: 120, windowMs: 60_000 }
const MESSAGE_METADATA = 'message'
const EVENT_LIMITS: Record<string, SocketRateLimit> = {
  joinSession: { limit: 10, windowMs: 60_000 },
  audioChunk: { limit: 100, windowMs: 1_000 },
}

@Injectable()
export class SocketThrottleInterceptor implements NestInterceptor {
  constructor(private readonly redis: RedisService) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const socket = context.switchToWs().getClient<Socket>()
    const user = (socket.data as RealtimeSocketData).user
    if (!user) return next.handle()

    const eventName =
      Reflect.getMetadata(MESSAGE_METADATA, context.getHandler()) ??
      context.getHandler().name
    const allowed = await this.consume(user.userId, eventName)
    if (!allowed) {
      socket.emit('error', 'RATE_LIMITED')
      return EMPTY
    }

    return next.handle()
  }

  private async consume(userId: string, eventName: string): Promise<boolean> {
    const policy = EVENT_LIMITS[eventName] ?? DEFAULT_LIMIT
    const now = Date.now()
    const key = `ws:throttle:${userId}:${eventName}`
    await this.redis.client.zremrangebyscore(key, '-inf', now - policy.windowMs)
    const count = await this.redis.client.zcard(key)
    if (count >= policy.limit) return false
    await this.redis.client
      .multi()
      .zadd(key, now, `${now}:${Math.random().toString(36).slice(2)}`)
      .pexpire(key, policy.windowMs)
      .exec()
    return true
  }
}
