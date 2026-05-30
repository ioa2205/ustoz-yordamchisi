import { Module } from '@nestjs/common'
import { ClassroomsModule } from '../classrooms/classrooms.module.js'
import { GradesController } from './grades.controller.js'
import { GradesService } from './grades.service.js'

@Module({
  imports: [ClassroomsModule],
  controllers: [GradesController],
  providers: [GradesService],
  exports: [GradesService],
})
export class GradesModule {}
