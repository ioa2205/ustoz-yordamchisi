import { Global, Logger, Module, type FactoryProvider, type OnApplicationShutdown } from '@nestjs/common'
import { Inject, Injectable } from '@nestjs/common'
import { Redis, type Redis as RedisType } from 'ioredis'
import { EnvService } from '../config/env.service.js'
import { ConfigModule } from '../config/config.module.js'
import { REDIS_CLIENT } from './redis.constants.js'
import { RedisService } from './redis.service.js'

const logger = new Logger('Redis')

const redisProvider: FactoryProvider<RedisType> = {
  provide: REDIS_CLIENT,
  inject: [EnvService],
  useFactory: (env: EnvService): RedisType => {
    const client = new Redis(env.get('REDIS_URL'), {
      lazyConnect: false,
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      retryStrategy: (times: number) => Math.min(times * 200, 5_000),
      reconnectOnError: () => true,
    })

    client.on('error', (err: Error) => logger.error({ err: err.message }, 'Redis error'))
    client.on('connect', () => logger.log('Redis connecting'))
    client.on('ready', () => logger.log('Redis ready'))
    client.on('close', () => logger.warn('Redis connection closed'))
    client.on('reconnecting', () => logger.warn('Redis reconnecting'))

    return client
  },
}

@Injectable()
class RedisLifecycle implements OnApplicationShutdown {
  constructor(@Inject(REDIS_CLIENT) private readonly client: RedisType) {}

  async onApplicationShutdown(): Promise<void> {
    try {
      await this.client.quit()
      logger.log('Redis disconnected')
    } catch (err) {
      logger.error({ err: (err as Error).message }, 'Error during Redis shutdown')
    }
  }
}

@Global()
@Module({
  imports: [ConfigModule],
  providers: [redisProvider, RedisService, RedisLifecycle],
  exports: [REDIS_CLIENT, RedisService],
})
export class RedisModule {}
