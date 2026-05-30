import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common'
import { AdminJobsProducer } from '../../jobs/producers/admin-jobs.producer.js'

/** Cron schedule for every repeatable admin job — `[jobName, cronPattern]`. */
const SCHEDULES: ReadonlyArray<readonly [string, string]> = [
  ['compute-daily-metrics', '30 0 * * *'],
  ['compute-ai-usage-daily', '15 0 * * *'],
  ['detect-anomalies', '0 * * * *'],
  ['expire-impersonations', '* * * * *'],
  ['archive-audit-monthly', '0 4 1 * *'],
  ['gdpr-delete', '0 3 * * *'],
]

/**
 * Registers the admin repeatable (cron) jobs once the app is up. Registration
 * is idempotent (stable `jobId` per schedule), so it is safe to run on every
 * instance — the worker is what actually processes the jobs.
 */
@Injectable()
export class AdminJobsScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminJobsScheduler.name)

  constructor(private readonly producer: AdminJobsProducer) {}

  async onApplicationBootstrap(): Promise<void> {
    for (const [name, pattern] of SCHEDULES) {
      try {
        await this.producer.registerRepeatable(name, pattern)
      } catch (err) {
        this.logger.warn(
          { err: err instanceof Error ? err.message : String(err), name },
          'failed to register scheduled job',
        )
      }
    }
    this.logger.log(`registered ${SCHEDULES.length} admin scheduled jobs`)
  }
}
