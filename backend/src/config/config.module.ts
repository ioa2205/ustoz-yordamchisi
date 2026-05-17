import { Global, Module } from '@nestjs/common'
import { ConfigModule as NestConfigModule } from '@nestjs/config'
import { EnvService } from './env.service.js'
import { validateEnv } from './env.validate.js'

@Global()
@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
  ],
  providers: [EnvService],
  exports: [EnvService, NestConfigModule],
})
export class ConfigModule {}
