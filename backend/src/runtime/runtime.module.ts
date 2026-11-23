import { Global, Module } from '@nestjs/common'
import { ConfigModule } from '../config/config.module.js'
import { RuntimeController } from './runtime.controller.js'
import { RuntimeService } from './runtime.service.js'

@Global()
@Module({
  imports: [ConfigModule],
  controllers: [RuntimeController],
  providers: [RuntimeService],
  exports: [RuntimeService],
})
export class RuntimeModule {}
