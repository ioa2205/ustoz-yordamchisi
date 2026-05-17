import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import { Controller, Get, Module } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { Test } from '@nestjs/testing'
import {
  FastifyAdapter,
} from '@nestjs/platform-fastify'
import { AppModule } from '../src/app.module.js'
import { Public } from '../src/common/decorators/public.decorator.js'
import { BusinessException } from '../src/common/exceptions/business.exception.js'
import { ErrorCodes } from '../src/common/errors/error-codes.js'
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter.js'
import {
  echoRequestIdHook,
  genRequestId,
  REQUEST_ID_HEADER,
} from '../src/common/middleware/request-id.middleware.js'

@Controller('_test')
class TestThrowController {
  @Public()
  @Get('throw')
  throwBusiness(): never {
    throw new BusinessException({
      status: 422,
      code: ErrorCodes.BUSINESS_RULE_VIOLATION,
      message: 'Forced failure for envelope test',
      details: { reason: 'test' },
    })
  }

  @Public()
  @Get('boom')
  throwUnknown(): never {
    throw new Error('Unexpected boom')
  }
}

@Module({
  imports: [AppModule],
  controllers: [TestThrowController],
})
class TestAppModule {}

describe('Error envelope (e2e)', () => {
  let app: NestFastifyApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [TestAppModule] }).compile()
    const adapter = new FastifyAdapter({
      genReqId: genRequestId,
      requestIdHeader: REQUEST_ID_HEADER,
    })
    adapter.getInstance().addHook('onRequest', echoRequestIdHook as never)
    app = moduleRef.createNestApplication<NestFastifyApplication>(adapter, { logger: false })
    app.useGlobalFilters(new HttpExceptionFilter())
    app.setGlobalPrefix('api/v1', { exclude: ['/health/live'] })
    await app.init()
    await app.getHttpAdapter().getInstance().ready()
  })

  afterAll(async () => {
    await app.close()
  })

  it('shapes BusinessException as the canonical envelope', async () => {
    const res = await supertest(app.getHttpServer()).get('/api/v1/_test/throw')
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe(ErrorCodes.BUSINESS_RULE_VIOLATION)
    expect(res.body.error.message).toBe('Forced failure for envelope test')
    expect(res.body.error.details).toEqual({ reason: 'test' })
    expect(typeof res.body.error.requestId).toBe('string')
    expect(res.body.error.requestId.length).toBeGreaterThan(0)
    expect(typeof res.body.error.documentationUrl).toBe('string')
  })

  it('shapes unknown errors as INTERNAL_ERROR', async () => {
    const res = await supertest(app.getHttpServer()).get('/api/v1/_test/boom')
    expect(res.status).toBe(500)
    expect(res.body.error.code).toBe(ErrorCodes.INTERNAL_ERROR)
    expect(typeof res.body.error.requestId).toBe('string')
  })

  it('shapes 404s as NOT_FOUND', async () => {
    const res = await supertest(app.getHttpServer()).get('/api/v1/does-not-exist')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe(ErrorCodes.NOT_FOUND)
    expect(typeof res.body.error.requestId).toBe('string')
  })
})
