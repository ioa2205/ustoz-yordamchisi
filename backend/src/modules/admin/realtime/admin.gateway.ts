import { Logger, type OnModuleDestroy } from '@nestjs/common'
import {
  type OnGatewayConnection,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets'
import type { Redis } from 'ioredis'
import type { Namespace, Socket } from 'socket.io'
import { WsAuthGuard } from '../../../common/guards/ws-auth.guard.js'
import { PermissionService } from '../../../common/rbac/permission.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import { SOCKET_CORS } from '../../realtime/realtime.types.js'
import { RedisAdapterService } from '../../realtime/redis-adapter.service.js'
import { ADMIN_EVENTS_CHANNEL, type AdminEvent } from '../common/admin-events.js'
import { disconnectRedis, reconnectRedis } from '../../../runtime/reconnect.js'

/**
 * `/admin` Socket.io namespace. Handshake requires `audit:read` at minimum.
 *
 * Rooms:
 *  - `dashboard`         — live system-health + anomalies
 *  - `impersonations`    — active-impersonation stream
 *  - `exports:<jobId>`   — progress of a streaming export
 *
 * Cross-instance admin events arrive on the `admin:events` Redis channel and
 * are relayed to the relevant room.
 */
@WebSocketGateway({ namespace: '/admin', cors: SOCKET_CORS })
export class AdminGateway implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy {
  private readonly logger = new Logger(AdminGateway.name)

  @WebSocketServer()
  private namespace!: Namespace

  /** Dedicated pub/sub connection for `admin:events`; closed on shutdown. */
  private adminEventsSub: Redis | null = null

  constructor(
    private readonly wsAuth: WsAuthGuard,
    private readonly permissions: PermissionService,
    private readonly redis: RedisService,
    private readonly redisAdapter: RedisAdapterService,
  ) {}

  afterInit(namespace: Namespace): void {
    this.redisAdapter.registerServer(namespace)
    namespace.use((socket, next) => {
      this.authorize(socket)
        .then(() => next())
        .catch(() => next(new Error('UNAUTHORIZED')))
    })
    void this.subscribeToAdminEvents()
  }

  handleConnection(socket: Socket): void {
    if (!socket.data.user) socket.disconnect(true)
  }

  /**
   * Closes the dedicated `admin:events` subscriber. Without this the duplicated
   * ioredis connection outlives the Nest app — a leaked subscriber keeps firing
   * `relay()` against an already-closed Socket.io adapter.
   */
  async onModuleDestroy(): Promise<void> {
    const sub = this.adminEventsSub
    this.adminEventsSub = null
    if (!sub) return
    try {
      await sub.quit()
    } catch {
      sub.disconnect()
    }
  }

  async pauseForIdle(): Promise<void> {
    if (this.adminEventsSub) await disconnectRedis(this.adminEventsSub)
  }

  async resumeAfterIdle(): Promise<void> {
    if (this.adminEventsSub) await reconnectRedis(this.adminEventsSub)
  }

  @SubscribeMessage('subscribe')
  async subscribe(
    @ConnectedSocket() socket: Socket,
    @MessageBody() payload: unknown,
  ): Promise<{ ok: boolean; room?: string }> {
    const room = this.parseRoom(payload)
    if (!room) return { ok: false }
    await socket.join(room)
    return { ok: true, room }
  }

  @SubscribeMessage('unsubscribe')
  async unsubscribe(
    @ConnectedSocket() socket: Socket,
    @MessageBody() payload: unknown,
  ): Promise<{ ok: boolean }> {
    const room = this.parseRoom(payload)
    if (room) await socket.leave(room)
    return { ok: Boolean(room) }
  }

  /** Handshake gate: authenticate, then require `audit:read`. */
  private async authorize(socket: Socket): Promise<void> {
    const user = await this.wsAuth.authenticate(socket)
    const ok = await this.permissions.hasPermission(user.userId, user.role, 'audit:read')
    if (!ok) throw new Error('FORBIDDEN')
  }

  private parseRoom(payload: unknown): string | null {
    const room = (payload as { room?: unknown } | undefined)?.room
    if (typeof room !== 'string') return null
    if (room === 'dashboard' || room === 'impersonations') return room
    if (room.startsWith('exports:') && room.length > 'exports:'.length) return room
    return null
  }

  private async subscribeToAdminEvents(): Promise<void> {
    try {
      const sub = this.redis.client.duplicate()
      this.adminEventsSub = sub
      await sub.subscribe(ADMIN_EVENTS_CHANNEL)
      sub.on('message', (_channel, raw) => {
        try {
          this.relay(JSON.parse(raw) as AdminEvent)
        } catch {
          /* malformed event — ignore */
        }
      })
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'admin events subscriber unavailable',
      )
    }
  }

  private relay(event: AdminEvent): void {
    if (!this.namespace) return
    switch (event.type) {
      case 'impersonation.started':
      case 'impersonation.ended':
        this.namespace.to('impersonations').emit(event.type, event)
        break
      case 'anomaly.detected':
        this.namespace.to('dashboard').emit('anomaly.detected', event)
        break
      case 'flag.changed':
        this.namespace.to('dashboard').emit('flag.changed', event)
        break
      case 'export.progress':
        this.namespace.to(`exports:${event.jobId}`).emit('export.progress', event)
        break
    }
  }
}
