import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import type { LoggerOptions } from 'pino'
import { createLogger } from '@app/observability'
import { AppModule } from './app.module.js'
import { EnvService } from './config/env.service.js'
import { PinoLoggerService } from './common/logger/pino-logger.service.js'

/**
 * Worker entrypoint — boots the Nest application context without an HTTP
 * listener. BullMQ workers register themselves via `@Processor` providers in
 * `JobsModule`, so simply creating the context is enough to start consuming
 * jobs. `app.enableShutdownHooks()` plus the SIGTERM handler below ensures
 * Fly's grace period (90 s, configured in fly.toml) waits for active jobs to
 * drain before the process exits.
 *
 * Used by the `ta-worker` Fly app: `CMD ["node","dist/main.worker.js"]`. The
 * same image runs as the API app with the default CMD.
 */
export async function bootstrapWorker(): Promise<void> {
  // Worker must be in `on` (preferred) or `both` (dev convenience) mode.
  // Reject misconfiguration explicitly so a deploy with WORKER_MODE=off never
  // silently boots a no-op worker.
  process.env.WORKER_MODE ??= 'on'
  if (process.env.WORKER_MODE === 'off') {
    throw new Error('main.worker.ts requires WORKER_MODE=on or both')
  }

  const loggerOptions: LoggerOptions = {}
  if (process.env.NODE_ENV === 'development') {
    loggerOptions.transport = {
      target: 'pino-pretty',
      options: { singleLine: true, colorize: true },
    }
  }
  const pinoLogger = createLogger('backend-worker', loggerOptions)

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: new PinoLoggerService(pinoLogger),
  })
  app.enableShutdownHooks()

  const env = app.get(EnvService)
  pinoLogger.info(
    { mode: env.get('WORKER_MODE'), env: env.get('NODE_ENV') },
    'Worker started',
  )

  const shutdown = async (signal: string): Promise<void> => {
    pinoLogger.info({ signal }, 'Worker shutdown signal received')
    try {
      // `app.close()` triggers `OnApplicationShutdown` on every provider, which
      // includes the BullMQ Worker classes — they finish active jobs before
      // returning. Fly waits up to its grace period for this.
      await app.close()
      process.exit(0)
    } catch (err) {
      pinoLogger.error({ err: (err as Error).message }, 'Worker shutdown error')
      process.exit(1)
    }
  }

  process.once('SIGTERM', () => void shutdown('SIGTERM'))
  process.once('SIGINT', () => void shutdown('SIGINT'))
}

// Only run when invoked directly (e.g. `node dist/main.worker.js`). When
// `main.ts` imports this module to delegate, it calls `bootstrapWorker` itself.
const invokedDirectly = (() => {
  if (typeof process.argv[1] !== 'string') return false
  const entry = process.argv[1].replace(/\\/g, '/')
  return entry.endsWith('main.worker.js') || entry.endsWith('main.worker.ts')
})()

if (invokedDirectly) {
  bootstrapWorker().catch((err) => {
    const isEnvErr = (err as { name?: string })?.name === 'EnvValidationError'
    // eslint-disable-next-line no-console
    console.error(
      JSON.stringify({
        level: 'fatal',
        msg: isEnvErr ? 'Invalid environment configuration' : 'Worker bootstrap failed',
        err: err instanceof Error ? err.message : String(err),
        ...(isEnvErr ? { issues: (err as { issues?: unknown }).issues } : {}),
      }),
    )
    process.exit(1)
  })
}
