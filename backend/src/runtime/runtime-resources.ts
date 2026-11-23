import type { INestApplication } from '@nestjs/common'
import { DiscoveryService } from '@nestjs/core'
import { WorkerHost } from '@nestjs/bullmq'
import { Queue, type RedisClient } from 'bullmq'
import { PrismaConnection } from '../prisma/prisma.connection.js'
import { RedisService } from '../redis/redis.service.js'
import { JobBookkeepingService } from '../modules/jobs/job-bookkeeping.service.js'
import { JobsGateway } from '../modules/realtime/jobs.gateway.js'
import { RedisAdapterService } from '../modules/realtime/redis-adapter.service.js'
import { AdminGateway } from '../modules/admin/realtime/admin.gateway.js'
import { ObservabilityMetricsService } from '../observability/observability-metrics.service.js'
import { FeatureFlagService } from '../common/feature-flag.service.js'
import { PermissionService } from '../common/rbac/permission.service.js'
import type { IdleResources } from './idle-coordinator.js'
import { IdleWorker } from './idle-worker.js'
import { disconnectRedis, reconnectRedis } from './reconnect.js'

export class RuntimeResources implements IdleResources {
  private readonly pausedByIdle = new Set<IdleWorker>()

  private constructor(
    private readonly workers: IdleWorker[],
    private readonly queueClients: RedisClient[],
    private readonly prisma: PrismaConnection,
    private readonly redis: RedisService,
    private readonly bookkeeping: JobBookkeepingService,
    private readonly jobs: JobsGateway,
    private readonly adapter: RedisAdapterService,
    private readonly admin: AdminGateway,
    private readonly metrics: ObservabilityMetricsService,
    private readonly flags: FeatureFlagService,
    private readonly permissions: PermissionService,
  ) {}

  static async create(app: INestApplication): Promise<RuntimeResources> {
    const instances = new Set(
      app
        .get(DiscoveryService)
        .getProviders()
        .map((wrapper) => wrapper.instance as unknown),
    )
    const workers: IdleWorker[] = []
    const queues: Queue[] = []
    for (const instance of instances) {
      if (instance instanceof Queue) queues.push(instance)
      if (instance instanceof WorkerHost) {
        if (!(instance.worker instanceof IdleWorker))
          throw new Error('Unmanaged worker: idle mode cannot release its connections safely')
        workers.push(instance.worker)
      }
    }
    return new RuntimeResources(
      workers,
      [...new Set(await Promise.all(queues.map((queue) => queue.client)))],
      app.get(PrismaConnection),
      app.get(RedisService),
      app.get(JobBookkeepingService),
      app.get(JobsGateway),
      app.get(RedisAdapterService),
      app.get(AdminGateway),
      app.get(ObservabilityMetricsService),
      app.get(FeatureFlagService),
      app.get(PermissionService),
    )
  }

  hasClients(): boolean {
    return this.adapter.hasClients()
  }

  async quiesce(): Promise<void> {
    await Promise.all([
      this.metrics.pauseForIdle(),
      ...this.workers.map(async (worker) => {
        if (!worker.isPaused()) {
          this.pausedByIdle.add(worker)
        }
        await worker.drainForIdle()
      }),
    ])
  }

  async suspend(): Promise<void> {
    // Stop event readers and finish their DB/notification callbacks first.
    await Promise.all([this.jobs.pauseForIdle(), this.bookkeeping.pauseForIdle()])
    await Promise.all([
      this.admin.pauseForIdle(),
      this.adapter.pauseForIdle(),
      this.flags.pauseForIdle(),
      this.permissions.pauseForIdle(),
    ])
    await Promise.all(this.workers.map((worker) => worker.suspendConnections()))
    await Promise.all(
      [...this.queueClients, this.redis.client].map((client) => disconnectRedis(client)),
    )
    await this.prisma.onModuleDestroy()
  }

  async resume(): Promise<void> {
    // Wait for every connection attempt before reporting failure; otherwise a
    // slower attempt could reopen a socket after failed-wake cleanup.
    const connections = await Promise.allSettled([
      this.prisma.resumeAfterIdle(),
      reconnectRedis(this.redis.client),
      ...this.queueClients.map((client) => reconnectRedis(client)),
      ...this.workers.map((worker) => worker.resumeConnections()),
    ])
    const failure = connections.find((result) => result.status === 'rejected')
    if (failure?.status === 'rejected') throw failure.reason
    // Listeners must be ready before workers can emit new completions.
    await Promise.all([
      this.jobs.resumeAfterIdle(),
      this.bookkeeping.resumeAfterIdle(),
      this.adapter.resumeAfterIdle(),
      this.admin.resumeAfterIdle(),
      this.flags.resumeAfterIdle(),
      this.permissions.resumeAfterIdle(),
    ])
    for (const worker of this.pausedByIdle) worker.resume()
    this.pausedByIdle.clear()
    this.metrics.resumeAfterIdle()
  }
}
