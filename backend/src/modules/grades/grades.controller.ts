import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  bulkGradesSchema,
  gradebookQuerySchema,
  updateGradeSchema,
  upsertGradeSchema,
  type BulkGradesInput,
  type GradebookQuery,
  type UpdateGradeInput,
  type UpsertGradeInput,
} from '@app/zod-schemas/academic'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { GradesService } from './grades.service.js'

@ApiTags('grades')
@Controller()
export class GradesController {
  constructor(private readonly grades: GradesService) {}

  @Get('classrooms/:id/gradebook')
  gradebook(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query(new ZodValidationPipe(gradebookQuerySchema)) q: GradebookQuery) {
    return this.grades.gradebook(user, id, q)
  }

  @Post('grades')
  create(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(upsertGradeSchema)) body: UpsertGradeInput) {
    return this.grades.upsert(user, body)
  }

  @Patch('grades/:id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(updateGradeSchema)) body: UpdateGradeInput) {
    return this.grades.update(user, id, body)
  }

  @Post('grades/bulk')
  bulk(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(bulkGradesSchema)) body: BulkGradesInput) {
    return this.grades.bulk(user, body)
  }

  @Delete('grades/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.grades.delete(user, id)
  }
}
