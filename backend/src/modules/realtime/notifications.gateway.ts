import { Logger, UseGuards } from '@nestjs/common'
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets'
import type { Namespace, Socket } from 'socket.io'
import { WsAuthGuard } from '../../common/guards/ws-auth.guard.js'
import { PresenceService } from './presence.service.js'
import { RedisAdapterService } from './redis-adapter.service.js'
import { SOCKET_CORS, userRoom, type RealtimeSocketData } from './realtime.types.js'
import { onUserRealtimeEvent } from './realtime-events.js'

const NOTIFICATION_EVENTS = new Set([
  'notification:new',
  'notification:read',
  'notification:read-all',
])

@UseGuards(WsAuthGuard)
@WebSocketGateway({ namespace: '/notifications', cors: SOCKET_CORS })
export class NotificationsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(NotificationsGateway.name)

  @WebSocketServer()
  private namespace!: Namespace

  constructor(
    private readonly auth: WsAuthGuard,
    private readonly presence: PresenceService,
    private readonly redisAdapter: RedisAdapterService,
  ) {}

  afterInit(namespace: Namespace): void {
    this.redisAdapter.registerServer(namespace)
    namespace.use((socket, next) => {
      this.auth
        .authenticate(socket)
        .then(() => next())
        .catch(() => next(new Error('UNAUTHORIZED')))
    })
    onUserRealtimeEvent(({ userId, event, payload }) => {
      if (!NOTIFICATION_EVENTS.has(event)) return
      this.namespace.to(userRoom(userId)).emit(event, payload)
    })
  }

  async handleConnection(socket: Socket): Promise<void> {
    const user = (socket.data as RealtimeSocketData).user
    if (!user) {
      socket.disconnect(true)
      return
    }
    await socket.join(userRoom(user.userId))
    await this.presence.markConnected(user.userId, socket.id)
  }

  async handleDisconnect(socket: Socket): Promise<void> {
    const user = (socket.data as RealtimeSocketData).user
    if (user) await this.presence.markDisconnected(user.userId, socket.id)
  }
}
