/**
 * Backfill `DailyMetric` rows for the dashboard's first run.
 *
 *   pnpm --filter backend exec tsx scripts/backfill-daily-metrics.ts [days]
 *
 * `days` (default 30) — number of trailing days to compute, oldest first.
 * Idempotent: re-running upserts the same rows.
 */
import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { AdminJobRunner } from '../src/modules/admin/jobs/admin-job-runner.service.js'

const DAY_MS = 24 * 60 * 60 * 1000

async function main(): Promise<void> {
  const days = Math.max(1, Math.min(365, Number(process.argv[2] ?? 30)))
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  })
  try {
    const runner = app.get(AdminJobRunner, { strict: false })
    for (let i = days; i >= 1; i--) {
      const day = new Date(Date.now() - i * DAY_MS)
      const result = await runner.computeDailyMetrics(day)
      // eslint-disable-next-line no-console
      console.log(`computed DailyMetric for ${result.date}`)
    }
  } finally {
    await app.close()
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err)
  process.exit(1)
})
