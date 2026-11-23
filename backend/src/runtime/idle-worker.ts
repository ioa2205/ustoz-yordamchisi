import { Worker, type Processor, type WorkerOptions } from 'bullmq'
import { Redis, type RedisOptions } from 'ioredis'
import { disconnectRedis, reconnectRedis } from './reconnect.js'

/** Capture the public duplicate() call used for BullMQ's blocking connection.
 * Its Connection constructor hook covers only the regular connection. */
export class IdleWorker extends Worker {
  private readonly idleClients: Set<Redis>

  constructor(name: string, processor?: Processor | string | URL | null, options?: WorkerOptions) {
    if (!options?.connection) throw new Error('Worker requires a connection')
    const source = options.connection as Redis
    let client: Redis
    if (typeof source.duplicate === 'function') {
      client = source.duplicate({ maxRetriesPerRequest: null })
    } else {
      const config = options.connection as RedisOptions & { url?: string }
      const settings = { ...config, maxRetriesPerRequest: null }
      client = config.url ? new Redis(config.url, settings) : new Redis(settings)
    }
    const clients = new Set([client])
    const duplicate = client.duplicate.bind(client)
    client.duplicate = (...args: Parameters<Redis['duplicate']>) => {
      const duplicated = duplicate(...args)
      clients.add(duplicated)
      return duplicated
    }
    super(name, processor, { ...options, connection: client })
    this.idleClients = clients
  }

  async suspendConnections(): Promise<void> {
    // pause(false) must have completed before this is called: running jobs keep
    // their locks and connections until they finish, with no forced timeout.
    if (!this.isPaused()) throw new Error(`Worker ${this.name} must be drained before idle`)
    await Promise.all([...this.idleClients].map((client) => disconnectRedis(client)))
  }

  async drainForIdle(): Promise<void> {
    await this.pause(false)
    // An operator may already have called pause(true). Its active jobs still
    // need to finish; isRunning() is public and becomes false when the loop drains.
    while (this.isRunning()) await new Promise((resolve) => setTimeout(resolve, 25))
  }

  async resumeConnections(): Promise<void> {
    const results = await Promise.allSettled(
      [...this.idleClients].map((client) => reconnectRedis(client)),
    )
    const failure = results.find((result) => result.status === 'rejected')
    if (failure?.status === 'rejected') throw failure.reason
  }

  override async close(force = false): Promise<void> {
    await super.close(force)
    // BullMQ treats our supplied regular client as shared. We own its shutdown.
    await Promise.all([...this.idleClients].map((client) => disconnectRedis(client)))
  }
}
