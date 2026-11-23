import { DynamicModule, Module, type Provider } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { createBullMqTelemetry } from '@app/observability'
import { ConfigModule } from '../../config/config.module.js'
import { EnvService } from '../../config/env.service.js'
import { RedisModule } from '../../redis/redis.module.js'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { AiGatewayModule } from '../ai-gateway/ai-gateway.module.js'
import { FilesModule } from '../files/files.module.js'
import { ALL_QUEUE_NAMES, QUEUE_POLICIES } from './queues.js'
import { JobsController } from './jobs.controller.js'
import { JobBookkeepingService } from './job-bookkeeping.service.js'
import { AiGenerationProducer } from './producers/ai-generation.producer.js'
import { EmailProducer } from './producers/email.producer.js'
import { ExportProducer } from './producers/export.producer.js'
import { SmsProducer } from './producers/sms.producer.js'
import { SyncEmaktabProducer } from './producers/sync-emaktab.producer.js'
import { SyncGoogleCalendarProducer } from './producers/sync-google-calendar.producer.js'
import { RecomputeRiskProducer } from './producers/recompute-risk.producer.js'
import { VirusScanProducer } from './producers/virus-scan.producer.js'
import { CleanupProducer } from './producers/cleanup.producer.js'
import { AdminJobsProducer } from './producers/admin-jobs.producer.js'
import { AiGenerationProcessor } from './processors/ai-generation.processor.js'
import { ExportProcessor } from './processors/export.processor.js'
import { SyncEmaktabProcessor } from './processors/sync-emaktab.processor.js'
import { SyncGoogleCalendarProcessor } from './processors/sync-google-calendar.processor.js'
import { EmailService } from '../notifications/email/email.service.js'
import { EmailProcessor } from '../notifications/email/email.processor.js'
import { EskizClient } from '../notifications/sms/eskiz.client.js'
import { SmsService } from '../notifications/sms/sms.service.js'
import { SmsProcessor } from '../notifications/sms/sms.processor.js'
import { NotificationPreferencesService } from '../notifications/preferences.service.js'
import { VirusScanProcessor } from '../files/virus-scan.processor.js'
import { CleanupProcessor } from '../files/cleanup.processor.js'
import { IdleWorker } from '../../runtime/idle-worker.js'

// BullModule exposes this constructor hook as public API. The worker behaves
// normally when idle mode is disabled; its extra connection handles allow a
// reversible suspension without closing or replacing a WorkerHost.
BullModule.workerClass = IdleWorker

const PRODUCERS = [
  AiGenerationProducer,
  EmailProducer,
  ExportProducer,
  SmsProducer,
  SyncEmaktabProducer,
  SyncGoogleCalendarProducer,
  RecomputeRiskProducer,
  VirusScanProducer,
  CleanupProducer,
  AdminJobsProducer,
]

const PROCESSORS = [
  AiGenerationProcessor,
  EmailProcessor,
  ExportProcessor,
  SmsProcessor,
  SyncEmaktabProcessor,
  SyncGoogleCalendarProcessor,
  VirusScanProcessor,
  CleanupProcessor,
]

export interface JobsModuleOptions {
  /** When true, register `@Processor` classes (boot BullMQ workers). */
  enableProcessors: boolean
}

@Module({})
export class JobsModule {
  /**
   * `forRoot` is preferred over a static `@Module` block because we need to
   * decide at boot time whether to spin up workers (which open extra Redis
   * connections and start consuming jobs). The API Fly app calls this with
   * `enableProcessors: false`; the worker Fly app passes `true`.
   */
  static forRoot(options: JobsModuleOptions): DynamicModule {
    const queueRegistrations = BullModule.registerQueueAsync(
      ...ALL_QUEUE_NAMES.map((name) => ({
        name,
        imports: [ConfigModule],
        inject: [EnvService],
        useFactory: (env: EnvService) => ({
          connection: { url: env.get('REDIS_URL') },
          defaultJobOptions: QUEUE_POLICIES[name].jobOptions,
          telemetry: createBullMqTelemetry(),
        }),
      })),
    )

    const bullRoot = BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [EnvService],
      useFactory: (env: EnvService) => ({
        connection: { url: env.get('REDIS_URL') },
        telemetry: createBullMqTelemetry(),
      }),
    })

    const processorProviders: Provider[] = options.enableProcessors ? [...PROCESSORS] : []

    return {
      module: JobsModule,
      // `global: true` so feature modules (lessons, resources, …) can inject
      // producers without each having to depend on the dynamic JobsModule
      // instance. Mirrors the same lookup behavior the AiGatewayController
      // already relied on implicitly.
      global: true,
      imports: [
        ConfigModule,
        RedisModule,
        PrismaModule,
        AiGatewayModule,
        FilesModule,
        bullRoot,
        queueRegistrations,
      ],
      controllers: [JobsController],
      providers: [
        ...PRODUCERS,
        ...processorProviders,
        EmailService,
        SmsService,
        EskizClient,
        NotificationPreferencesService,
        JobBookkeepingService,
      ],
      exports: [...PRODUCERS],
    }
  }
}
