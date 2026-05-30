import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets'
import type { Server, Socket } from 'socket.io'
import { WsAuthGuard } from '../../common/guards/ws-auth.guard.js'
import { PresenceService } from './presence.service.js'
import { RedisAdapterService } from './redis-adapter.service.js'
import { SOCKET_CORS, userRoom, type RealtimeSocketData } from './realtime.types.js'

@WebSocketGateway({ cors: SOCKET_CORS })
export class MainGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  private server!: Server

  constructor(
    private readonly auth: WsAuthGuard,
    private readonly presence: PresenceService,
    private readonly redisAdapter: RedisAdapterService,
  ) {}

  afterInit(server: Server): void {
    this.redisAdapter.registerServer(server)
    server.use((socket, next) => {
      this.auth
        .authenticate(socket)
        .then(() => next())
        .catch(() => next(new Error('UNAUTHORIZED')))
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
    socket.emit('welcome', {
      userId: user.userId,
      socketId: socket.id,
      namespace: '/',
    })
  }

  async handleDisconnect(socket: Socket): Promise<void> {
    const user = (socket.data as RealtimeSocketData).user
    if (user) await this.presence.markDisconnected(user.userId, socket.id)
  }
}
