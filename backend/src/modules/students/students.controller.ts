import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  bulkStudentsSchema,
  communicationLogSchema,
  createStudentSchema,
  learningGoalSchema,
  studentListQuerySchema,
  studentNoteSchema,
  updateCommunicationLogSchema,
  updateLearningGoalSchema,
  updateStudentNoteSchema,
  updateStudentSchema,
  type BulkStudentsInput,
  type CommunicationLogInput,
  type CreateStudentInput,
  type LearningGoalInput,
  type StudentListQuery,
  type StudentNoteInput,
  type UpdateCommunicationLogInput,
  type UpdateLearningGoalInput,
  type UpdateStudentInput,
  type UpdateStudentNoteInput,
} from '@app/zod-schemas/academic'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { StudentsService } from './students.service.js'

@ApiTags('students')
@Controller()
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get('students')
  list(@CurrentUser() user: AuthUser, @Query(new ZodValidationPipe(studentListQuerySchema)) q: StudentListQuery) {
    return this.students.list(user, q)
  }

  @Post('students')
  create(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(createStudentSchema)) body: CreateStudentInput) {
    return this.students.create(user, body)
  }

  @Post('students/bulk')
  bulk(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(bulkStudentsSchema)) body: BulkStudentsInput) {
    return this.students.bulk(user, body)
  }

  @Post('students/import')
  @HttpCode(HttpStatus.ACCEPTED)
  importCsv(@CurrentUser() user: AuthUser, @Query('classroomId') classroomId?: string) {
    return this.students.importCsv(user, classroomId)
  }

  @Get('students/:id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.students.get(user, id)
  }

  @Patch('students/:id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(updateStudentSchema)) body: UpdateStudentInput) {
    return this.students.update(user, id, body)
  }

  @Delete('students/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.students.softDelete(user, id)
  }

  @Get('students/:id/standards')
  standards(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.students.standards(user, id)
  }

  @Get('students/:id/notes')
  listNotes(@CurrentUser() user: AuthUser, @Param('id') studentId: string, @Query('classroomId') classroomId: string) {
    return this.students.listNotes(user, classroomId, studentId)
  }

  @Post('student-notes')
  createNote(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(studentNoteSchema)) body: StudentNoteInput) {
    return this.students.createNote(user, body)
  }

  @Patch('student-notes/:id')
  updateNote(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(updateStudentNoteSchema)) body: UpdateStudentNoteInput) {
    return this.students.updateNote(user, id, body)
  }

  @Delete('student-notes/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteNote(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.students.deleteNote(user, id)
  }

  @Get('students/:id/communication-logs')
  listCommunication(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.students.listCommunication(user, id)
  }

  @Post('communication-logs')
  createCommunication(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(communicationLogSchema)) body: CommunicationLogInput) {
    return this.students.createCommunication(user, body)
  }

  @Patch('communication-logs/:id')
  updateCommunication(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(updateCommunicationLogSchema)) body: UpdateCommunicationLogInput) {
    return this.students.updateCommunication(user, id, body)
  }

  @Delete('communication-logs/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteCommunication(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.students.deleteCommunication(user, id)
  }

  @Get('students/:id/learning-goals')
  listGoals(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.students.listGoals(user, id)
  }

  @Post('students/:id/learning-goals')
  createGoal(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(learningGoalSchema)) body: LearningGoalInput) {
    return this.students.createGoal(user, id, body)
  }

  @Patch('learning-goals/:id')
  updateGoal(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(updateLearningGoalSchema)) body: UpdateLearningGoalInput) {
    return this.students.updateGoal(user, id, body)
  }

  @Delete('learning-goals/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteGoal(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.students.deleteGoal(user, id)
  }

  @Post('students/:id/learning-goals/suggest')
  @HttpCode(HttpStatus.ACCEPTED)
  suggestGoal(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.students.suggestGoal(user, id)
  }
}
