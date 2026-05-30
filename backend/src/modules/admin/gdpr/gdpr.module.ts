import { Module } from '@nestjs/common'
import { ConfigModule } from '../../../config/config.module.js'
import { AuthModule } from '../../auth/auth.module.js'
import { GdprController } from './gdpr.controller.js'
import { GdprService } from './gdpr.service.js'

@Module({
  imports: [ConfigModule, AuthModule],
  controllers: [GdprController],
  providers: [GdprService],
  exports: [GdprService],
})
export class AdminGdprModule {}
