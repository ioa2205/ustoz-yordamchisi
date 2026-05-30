import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  attendanceHistoryQuerySchema,
  attendanceQuerySchema,
  upsertAttendanceSchema,
  type AttendanceHistoryQuery,
  type AttendanceQuery,
  type UpsertAttendanceInput,
} from '@app/zod-schemas/academic'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { AttendanceService } from './attendance.service.js'

@ApiTags('attendance')
@Controller()
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get('classrooms/:id/attendance')
  roster(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query(new ZodValidationPipe(attendanceQuerySchema)) q: AttendanceQuery) {
    return this.attendance.roster(user, id, q.date)
  }

  @Post('classrooms/:id/attendance')
  upsert(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(upsertAttendanceSchema)) body: UpsertAttendanceInput) {
    return this.attendance.upsert(user, id, body)
  }

  @Get('students/:id/attendance')
  history(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query(new ZodValidationPipe(attendanceHistoryQuerySchema)) q: AttendanceHistoryQuery) {
    return this.attendance.history(user, id, q)
  }
}
