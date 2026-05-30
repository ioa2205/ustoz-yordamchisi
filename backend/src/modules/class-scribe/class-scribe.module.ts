import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { AiGatewayModule } from '../ai-gateway/ai-gateway.module.js'
import { ClassroomsModule } from '../classrooms/classrooms.module.js'
import { FilesModule } from '../files/files.module.js'
import { ClassScribeController } from './class-scribe.controller.js'
import { ClassScribeRepository } from './class-scribe.repository.js'
import { ClassScribeService } from './class-scribe.service.js'
import { ClassScribeConsentService } from './consent.service.js'
import { ScribeStorageService } from './scribe-storage.service.js'

@Module({
  imports: [PrismaModule, AiGatewayModule, ClassroomsModule, FilesModule],
  controllers: [ClassScribeController],
  providers: [
    ClassScribeRepository,
    ClassScribeService,
    ClassScribeConsentService,
    ScribeStorageService,
  ],
  exports: [ClassScribeService, ClassScribeConsentService],
})
export class ClassScribeModule {}
