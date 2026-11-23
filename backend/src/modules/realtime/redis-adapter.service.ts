import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common'
import { createAdapter } from '@socket.io/redis-adapter'
import type { Redis } from 'ioredis'
import type { Namespace, Server } from 'socket.io'
import { RedisService } from '../../redis/redis.service.js'
import { disconnectRedis, reconnectRedis } from '../../runtime/reconnect.js'

type SocketServerLike = Server | Namespace

@Injectable()
export class RedisAdapterService implements OnApplicationShutdown {
  private readonly logger = new Logger(RedisAdapterService.name)
  private readonly registered = new Set<SocketServerLike>()
  private pubClient?: Redis
  private subClient?: Redis
  private adapterConstructor?: ReturnType<typeof createAdapter>
  private rootServer?: Server
  private readonly localAdapters = new Map<Server, NonNullable<Parameters<Server['adapter']>[0]>>()
  private suspended = false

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
      const local = root.adapter()
      if (!local) throw new Error('Socket.IO default adapter unavailable')
      this.localAdapters.set(root, local)
      root.adapter(this.adapterConstructor)
    }
    this.logger.log({ servers: roots.size }, 'Socket.IO Redis adapter initialized')
  }

  hasClients(): boolean {
    return [...this.registered].some(
      (server) => (this.toRootServer(server).engine?.clientsCount ?? 0) > 0,
    )
  }

  async pauseForIdle(): Promise<void> {
    if (!this.suspended && this.adapterConstructor) {
      // Redis adapter close() sends UNSUBSCRIBE. Detach it before disconnecting
      // Redis, and leave Socket.IO with its original local adapter while idle.
      const namespaces = new Set<Namespace>()
      for (const server of this.registered)
        namespaces.add('server' in server ? server : server.sockets)
      for (const namespace of namespaces) namespace.adapter.close()
      for (const [root, adapter] of this.localAdapters) root.adapter(adapter)
      if (this.subClient?.status === 'ready') await this.subClient.ping()
      this.suspended = true
    }
    await Promise.all(
      [this.pubClient, this.subClient]
        .filter((client): client is Redis => !!client)
        .map((client) => disconnectRedis(client)),
    )
  }

  async resumeAfterIdle(): Promise<void> {
    await Promise.all(
      [this.pubClient, this.subClient]
        .filter((client): client is Redis => !!client)
        .map((client) => reconnectRedis(client)),
    )
    if (this.suspended && this.adapterConstructor) {
      for (const root of this.localAdapters.keys()) root.adapter(this.adapterConstructor)
      this.suspended = false
    }
  }

  async onApplicationShutdown(signal?: string): Promise<void> {
    if (signal === 'SIGTERM' && this.rootServer) {
      await new Promise((resolve) => setTimeout(resolve, 10_000))
    }
    this.rootServer?.local.disconnectSockets(true)
    await Promise.allSettled([this.pubClient?.quit(), this.subClient?.quit()])
  }

  private toRootServer(server: SocketServerLike): Server {
    return 'server' in server ? server.server : server
  }
}
