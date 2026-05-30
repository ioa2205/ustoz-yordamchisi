import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { SyllabusController } from './syllabus.controller.js'
import { SyllabusService } from './syllabus.service.js'

@Module({
  imports: [PrismaModule],
  controllers: [SyllabusController],
  providers: [SyllabusService],
  exports: [SyllabusService],
})
export class SyllabusModule {}
