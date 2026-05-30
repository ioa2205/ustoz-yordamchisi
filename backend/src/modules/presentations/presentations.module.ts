import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { PresentationsController } from './presentations.controller.js'
import { PresentationsRepository } from './presentations.repository.js'
import { PresentationsService } from './presentations.service.js'

@Module({
  imports: [PrismaModule],
  controllers: [PresentationsController],
  providers: [PresentationsService, PresentationsRepository],
  exports: [PresentationsService, PresentationsRepository],
})
export class PresentationsModule {}
