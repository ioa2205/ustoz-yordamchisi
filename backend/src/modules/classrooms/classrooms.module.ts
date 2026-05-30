import { Module } from '@nestjs/common'
import { ClassroomsController } from './classrooms.controller.js'
import { ClassroomsRepository } from './classrooms.repository.js'
import { ClassroomsService } from './classrooms.service.js'

@Module({
  controllers: [ClassroomsController],
  providers: [ClassroomsRepository, ClassroomsService],
  exports: [ClassroomsRepository, ClassroomsService],
})
export class ClassroomsModule {}
