import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify'
import { IoAdapter } from '@nestjs/platform-socket.io'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import helmet from '@fastify/helmet'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import type { LoggerOptions } from 'pino'
import { createLogger } from '@app/observability'
import { AppModule } from './app.module.js'
import { EnvService } from './config/env.service.js'
import { PinoLoggerService } from './common/logger/pino-logger.service.js'
import { RedisAdapterService } from './modules/realtime/redis-adapter.service.js'
import {
  echoRequestIdHook,
  genRequestId,
  REQUEST_ID_HEADER,
} from './common/middleware/request-id.middleware.js'

const GLOBAL_PREFIX = 'api/v1'
const LIVENESS_PATH = '/health/live'

async function bootstrap(): Promise<void> {
  // `WORKER_MODE=on` means this process is the dedicated worker app — boot
  // the worker entrypoint (no HTTP) instead. One image, two CMDs.
  if (process.env.WORKER_MODE === 'on') {
    const { bootstrapWorker } = await import('./main.worker.js')
    await bootstrapWorker()
    return
  }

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
  })

  const env = app.get(EnvService)
  app.useWebSocketAdapter(new IoAdapter(app))

  // Cast plugins through `never` because `@fastify/cookie`'s module augmentation
  // re-types the FastifyInstance, which conflicts with the bare plugin signatures
  // helmet/cors/cookie ship. The runtime behavior is unaffected.
  await app.register(helmet as never, {
    contentSecurityPolicy: false, // Phase 21 tightens
    crossOriginEmbedderPolicy: false,
  })
  await app.register(cookie as never, {
    secret: env.get('CSRF_SECRET') ?? 'placeholder-cookie-secret',
  })
  await app.register(cors as never, {
    origin: env.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    exposedHeaders: [REQUEST_ID_HEADER],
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
  await app.listen(port, '0.0.0.0')
  await app.get(RedisAdapterService).initialize()

  pinoLogger.info(
    { port, env: env.get('NODE_ENV'), swagger: env.swaggerEnabled },
    'Backend listening',
  )

  const shutdown = async (signal: string): Promise<void> => {
    pinoLogger.info({ signal }, 'Shutdown signal received')
    try {
      await app.close()
      process.exit(0)
    } catch (err) {
      pinoLogger.error({ err: (err as Error).message }, 'Shutdown error')
      process.exit(1)
    }
  }

  process.once('SIGTERM', () => void shutdown('SIGTERM'))
  process.once('SIGINT', () => void shutdown('SIGINT'))
}

bootstrap().catch((err) => {
  const isEnvErr = (err as { name?: string })?.name === 'EnvValidationError'
  // eslint-disable-next-line no-console
  console.error(
    JSON.stringify({
      level: 'fatal',
      msg: isEnvErr ? 'Invalid environment configuration' : 'Bootstrap failed',
      err: err instanceof Error ? err.message : String(err),
      ...(isEnvErr ? { issues: (err as { issues?: unknown }).issues } : {}),
    }),
  )
  process.exit(1)
})
