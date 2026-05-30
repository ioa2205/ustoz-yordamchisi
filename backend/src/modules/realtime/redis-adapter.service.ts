import {
  Injectable,
  Logger,
  type OnApplicationShutdown,
} from '@nestjs/common'
import { createAdapter } from '@socket.io/redis-adapter'
import type { Redis } from 'ioredis'
import type { Namespace, Server } from 'socket.io'
import { RedisService } from '../../redis/redis.service.js'

type SocketServerLike = Server | Namespace

@Injectable()
export class RedisAdapterService implements OnApplicationShutdown {
  private readonly logger = new Logger(RedisAdapterService.name)
  private readonly registered = new Set<SocketServerLike>()
  private pubClient?: Redis
  private subClient?: Redis
  private adapterConstructor?: ReturnType<typeof createAdapter>
  private rootServer?: Server

  constructor(private readonly redis: RedisService) {}

  registerServer(server: SocketServerLike): void {
    this.registered.add(server)
    const root = this.toRootServer(server)
    this.rootServer ??= root
    if (this.adapterConstructor) {
      root.adapter(this.adapterConstructor)
    }
  }

  async initialize(): Promise<void> {
    if (this.adapterConstructor) return

    this.pubClient = this.redis.client.duplicate({ lazyConnect: true })
    this.subClient = this.redis.client.duplicate({
      lazyConnect: true,
      maxRetriesPerRequest: null,
    })
    await Promise.all([this.pubClient.connect(), this.subClient.connect()])
    this.adapterConstructor = createAdapter(this.pubClient, this.subClient)

    const roots = new Set<Server>()
    for (const server of this.registered) {
      roots.add(this.toRootServer(server))
    }
    for (const root of roots) {
      root.adapter(this.adapterConstructor)
    }
    this.logger.log({ servers: roots.size }, 'Socket.IO Redis adapter initialized')
  }

  async onApplicationShutdown(signal?: string): Promise<void> {
    if (signal === 'SIGTERM' && this.rootServer) {
      await new Promise((resolve) => setTimeout(resolve, 10_000))
    }
    this.rootServer?.disconnectSockets(true)
    await Promise.allSettled([
      this.pubClient?.quit(),
      this.subClient?.quit(),
    ])
  }

  private toRootServer(server: SocketServerLike): Server {
    return 'server' in server ? server.server : server
  }
}
