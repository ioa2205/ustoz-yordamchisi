import { Module } from '@nestjs/common'
import { ConfigModule } from '../../config/config.module.js'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { AiGatewayClient } from './ai-gateway.client.js'
import { AiGatewayController } from './ai-gateway.controller.js'
import { AiGatewayService } from './ai-gateway.service.js'

@Module({
  imports: [ConfigModule, PrismaModule],
  controllers: [AiGatewayController],
  providers: [AiGatewayClient, AiGatewayService],
  exports: [AiGatewayClient, AiGatewayService],
})
export class AiGatewayModule {}
