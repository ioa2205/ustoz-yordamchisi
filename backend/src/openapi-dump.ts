/**
 * Helper used by scripts/codegen-api.ts to build the OpenAPI document
 * without starting the HTTP listener. We bootstrap the Nest app with the
 * Fastify adapter (matching production), let `SwaggerModule.createDocument`
 * walk the decorators, then close the app immediately.
 *
 * Keeping this in `backend/src` (not in `scripts/`) means it shares the
 * exact same tsconfig + path mapping as the live app — no drift between
 * what the codegen sees and what production serves.
 */
import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { AppModule } from './app.module.js'

export async function buildOpenApiDocument(): Promise<unknown> {
  process.env.WORKER_MODE = 'off'
  process.env.NODE_ENV ??= 'test'

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: false }),
    { logger: false, abortOnError: false },
  )
  app.setGlobalPrefix('api/v1', { exclude: ['/health/live'] })

  const config = new DocumentBuilder()
    .setTitle('Teacher Assistant API')
    .setDescription('Ustoz Yordamchisi backend API.')
    .setVersion('codegen')
    .addServer('http://localhost:3001')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    .build()

  try {
    const document = SwaggerModule.createDocument(app, config)
    return document
  } finally {
    await app.close().catch(() => undefined)
  }
}
