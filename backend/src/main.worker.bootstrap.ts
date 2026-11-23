import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import type { LoggerOptions } from 'pino'
import { createLogger, shutdownOtel } from '@app/observability'
import { AppModule } from './app.module.js'
import { EnvService } from './config/env.service.js'
import { PinoLoggerService } from './common/logger/pino-logger.service.js'

export async function bootstrap(): Promise<void> {
  if (process.env.IDLE_MODE_ENABLED === 'true' || process.env.IDLE_MODE_ENABLED === '1') {
    throw new Error('IDLE_MODE_ENABLED requires one combined HTTP/worker service with WORKER_MODE=both')
  }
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
      await app.close()
      await shutdownOtel()
      process.exit(0)
    } catch (err) {
      pinoLogger.error({ err: (err as Error).message }, 'Worker shutdown error')
      process.exit(1)
    }
  }

  process.once('SIGTERM', () => void shutdown('SIGTERM'))
  process.once('SIGINT', () => void shutdown('SIGINT'))
}
