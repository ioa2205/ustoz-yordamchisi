import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify'
import { IoAdapter } from '@nestjs/platform-socket.io'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import cookie from '@fastify/cookie'
import type { LoggerOptions } from 'pino'
import { createLogger, shutdownOtel } from '@app/observability'
import { AppModule } from './app.module.js'
import { EnvService } from './config/env.service.js'
import { PinoLoggerService } from './common/logger/pino-logger.service.js'
import { RedisAdapterService } from './modules/realtime/redis-adapter.service.js'
import {
  echoRequestIdHook,
  genRequestId,
  REQUEST_ID_HEADER,
} from './common/middleware/request-id.middleware.js'
import { registerHttpSecurity } from './common/security/http-security.js'
import { RuntimeService } from './runtime/runtime.service.js'
import { RuntimeResources } from './runtime/runtime-resources.js'
import { registerHttpActivity } from './runtime/http-activity.js'

const GLOBAL_PREFIX = 'api/v1'
const LIVENESS_PATH = '/health/live'

export async function bootstrap(): Promise<void> {
  const loggerOptions: LoggerOptions = {}
  if (process.env.NODE_ENV === 'development') {
    loggerOptions.transport = {
      target: 'pino-pretty',
      options: { singleLine: true, colorize: true },
    }
  }
  const pinoLogger = createLogger('backend', loggerOptions)

  const adapter = new FastifyAdapter({
    trustProxy: true,
    bodyLimit: 1_048_576,
    genReqId: genRequestId,
    requestIdHeader: REQUEST_ID_HEADER,
  })

  for (const contentType of [
    'image/png',
    'image/jpeg',
    'image/webp',
    'audio/webm',
    'audio/ogg',
    'audio/wav',
    'application/pdf',
    'text/plain',
  ]) {
    adapter.getInstance().addContentTypeParser(contentType, { parseAs: 'buffer' }, (_req, body, done) => {
      done(null, body)
    })
  }

  adapter.getInstance().addHook('onRequest', echoRequestIdHook as never)

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, {
    logger: new PinoLoggerService(pinoLogger),
    rawBody: true,
  })

  const env = app.get(EnvService)
  const runtime = app.get(RuntimeService)
  if (runtime.enabled && env.get('WORKER_MODE') !== 'both') {
    throw new Error('IDLE_MODE_ENABLED requires WORKER_MODE=both on a single combined API/worker replica')
  }
  registerHttpActivity(adapter.getInstance(), runtime)
  app.useWebSocketAdapter(new IoAdapter(app))

  await registerHttpSecurity(app, env)
  await app.register(cookie as never, {
    secret: env.get('CSRF_SECRET') ?? 'placeholder-cookie-secret',
  })

  app.setGlobalPrefix(GLOBAL_PREFIX, {
    exclude: [LIVENESS_PATH],
  })
  app.enableShutdownHooks()

  if (env.swaggerEnabled) {
    const config = new DocumentBuilder()
      .setTitle('Teacher Assistant API')
      .setDescription('Ustoz Yordamchisi backend API.')
      .setVersion(process.env.npm_package_version ?? '0.0.0')
      .addServer(env.get('BACKEND_PUBLIC_URL'))
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
      .build()
    const document = SwaggerModule.createDocument(app, config)
    SwaggerModule.setup('docs', app, document, { useGlobalPrefix: true })
  }

  const port = env.get('BACKEND_PORT')
  // Bind to '::' (IPv6 dual-stack) so the app is reachable over Railway's
  // IPv6 network (health checks + private networking). On Linux this also
  // accepts IPv4 connections, so local dev and other hosts are unaffected.
  await app.listen(port, '::')
  await app.get(RedisAdapterService).initialize()
  runtime.initialize(await RuntimeResources.create(app))

  pinoLogger.info(
    { port, env: env.get('NODE_ENV'), swagger: env.swaggerEnabled },
    'Backend listening',
  )

  const shutdown = async (signal: string): Promise<void> => {
    pinoLogger.info({ signal }, 'Shutdown signal received')
    try {
      await app.close()
      await shutdownOtel()
      process.exit(0)
    } catch (err) {
      pinoLogger.error({ err: (err as Error).message }, 'Shutdown error')
      process.exit(1)
    }
  }

  process.once('SIGTERM', () => void shutdown('SIGTERM'))
  process.once('SIGINT', () => void shutdown('SIGINT'))
}
