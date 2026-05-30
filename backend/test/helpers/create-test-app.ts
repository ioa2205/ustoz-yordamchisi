import { Test, type TestingModuleBuilder } from '@nestjs/testing'
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify'
import { IoAdapter } from '@nestjs/platform-socket.io'
import { ThrottlerGuard } from '@nestjs/throttler'
import helmet from '@fastify/helmet'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import { AppModule } from '../../src/app.module.js'
import { EnvService } from '../../src/config/env.service.js'
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter.js'
import {
  echoRequestIdHook,
  genRequestId,
  REQUEST_ID_HEADER,
} from '../../src/common/middleware/request-id.middleware.js'

export interface TestAppOptions {
  configure?: (builder: TestingModuleBuilder) => TestingModuleBuilder
}

export const createTestApp = async (
  options: TestAppOptions = {},
): Promise<NestFastifyApplication> => {
  let builder = Test.createTestingModule({ imports: [AppModule] })
    // Tests share an IP (127.0.0.1) and would otherwise hit the `auth` bucket
    // limit within a single suite. Disable global rate limiting under test.
    .overrideGuard(ThrottlerGuard)
    .useValue({ canActivate: () => true })
  if (options.configure) builder = options.configure(builder)
  const moduleRef = await builder.compile()

  const adapter = new FastifyAdapter({
    trustProxy: true,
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

  const app = moduleRef.createNestApplication<NestFastifyApplication>(adapter, {
    logger: false,
  })

  const env = app.get(EnvService)
  app.useWebSocketAdapter(new IoAdapter(app))
  app.useGlobalFilters(new HttpExceptionFilter())

  await app.register(helmet as never, { contentSecurityPolicy: false })
  await app.register(cookie as never, { secret: 'test-cookie-secret' })
  await app.register(cors as never, { origin: env.corsOrigins, credentials: true })

  app.setGlobalPrefix('api/v1', { exclude: ['/health/live'] })
  app.enableShutdownHooks()

  await app.init()
  await app.getHttpAdapter().getInstance().ready()

  return app
}
