import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { JobsModule } from '../jobs/jobs.module.js'
import { LessonsController } from './lessons.controller.js'
import { LessonsRepository } from './lessons.repository.js'
import { LessonsService } from './lessons.service.js'

@Module({
  imports: [PrismaModule],
  controllers: [LessonsController],
  providers: [LessonsService, LessonsRepository],
  exports: [LessonsService, LessonsRepository],
})
export class LessonsModule {}
