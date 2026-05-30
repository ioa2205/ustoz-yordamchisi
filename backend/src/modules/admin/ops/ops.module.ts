import { Module, type Provider } from '@nestjs/common'
import { BullModule, getQueueToken } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { ALL_QUEUE_NAMES } from '../../jobs/queues.js'
import { AdminCacheController } from './cache.controller.js'
import { CacheService } from './cache.service.js'
import { AdminDbController } from './db.controller.js'
import { DbService } from './db.service.js'
import { AdminQueuesController } from './queues.controller.js'
import { ADMIN_QUEUE_MAP, QueuesService } from './queues.service.js'

// Build the name→Queue map by injecting every registered queue token.
const queueMapProvider: Provider = {
  provide: ADMIN_QUEUE_MAP,
  useFactory: (...queues: Queue[]) => new Map(queues.map((q) => [q.name, q])),
  inject: ALL_QUEUE_NAMES.map((name) => getQueueToken(name)),
}

@Module({
  imports: [BullModule.registerQueue(...ALL_QUEUE_NAMES.map((name) => ({ name })))],
  controllers: [AdminQueuesController, AdminDbController, AdminCacheController],
  providers: [queueMapProvider, QueuesService, DbService, CacheService],
  exports: [QueuesService, CacheService, DbService],
})
export class AdminOpsModule {}
