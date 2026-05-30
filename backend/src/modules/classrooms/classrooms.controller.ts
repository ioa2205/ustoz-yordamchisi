import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Req } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import type { FastifyRequest } from 'fastify'
import {
  assignmentListQuerySchema,
  bulkLearningStandardsSchema,
  classroomListQuerySchema,
  createAssignmentSchema,
  createClassroomSchema,
  generateAssignmentSchema,
  gradeCategorySchema,
  learningStandardSchema,
  linkStandardsSchema,
  updateAssignmentSchema,
  updateClassroomSchema,
  updateEnrollmentSchema,
  updateGradeCategorySchema,
  updateLearningStandardSchema,
  type AssignmentListQuery,
  type BulkLearningStandardsInput,
  type ClassroomListQuery,
  type CreateAssignmentInput,
  type CreateClassroomInput,
  type GenerateAssignmentInput,
  type GradeCategoryInput,
  type LearningStandardInput,
  type LinkStandardsInput,
  type UpdateAssignmentInput,
  type UpdateClassroomInput,
  type UpdateEnrollmentInput,
  type UpdateGradeCategoryInput,
  type UpdateLearningStandardInput,
  enrollStudentSchema,
  type EnrollStudentInput,
} from '@app/zod-schemas/academic'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { ClassroomsService } from './classrooms.service.js'

@ApiTags('classrooms')
@Controller()
export class ClassroomsController {
  constructor(private readonly classrooms: ClassroomsService) {}

  @Get('classrooms')
  list(@CurrentUser() user: AuthUser, @Query(new ZodValidationPipe(classroomListQuerySchema)) q: ClassroomListQuery) {
    return this.classrooms.list(user, q)
  }

  @Post('classrooms')
  create(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(createClassroomSchema)) body: CreateClassroomInput) {
    return this.classrooms.create(user, body)
  }

  @Get('classrooms/:id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.classrooms.get(user, id)
  }

  @Patch('classrooms/:id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(updateClassroomSchema)) body: UpdateClassroomInput) {
    return this.classrooms.update(user, id, body)
  }

  @Delete('classrooms/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.classrooms.softDelete(user, id)
  }

  @Post('classrooms/:id/archive')
  archive(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.classrooms.archive(user, id, true)
  }

  @Post('classrooms/:id/unarchive')
  unarchive(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.classrooms.archive(user, id, false)
  }

  @Get('classrooms/:id/dashboard')
  dashboard(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.classrooms.dashboard(user, id)
  }

  @Post('classrooms/:id/enroll')
  enroll(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(enrollStudentSchema)) body: EnrollStudentInput) {
    return this.classrooms.enroll(user, id, body.studentId)
  }

  @Patch('classrooms/:id/enrollments/:enrollmentId')
  updateEnrollment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('enrollmentId') enrollmentId: string,
    @Body(new ZodValidationPipe(updateEnrollmentSchema)) body: UpdateEnrollmentInput,
  ) {
    return this.classrooms.updateEnrollment(user, id, enrollmentId, body)
  }

  @Delete('classrooms/:id/enrollments/:enrollmentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async dropEnrollment(@CurrentUser() user: AuthUser, @Param('id') id: string, @Param('enrollmentId') enrollmentId: string): Promise<void> {
    await this.classrooms.dropEnrollment(user, id, enrollmentId)
  }

  @Get('classrooms/:id/assignments')
  listAssignments(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query(new ZodValidationPipe(assignmentListQuerySchema)) q: AssignmentListQuery) {
    return this.classrooms.listAssignments(user, id, q)
  }

  @Post('classrooms/:id/assignments')
  createAssignment(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(createAssignmentSchema)) body: CreateAssignmentInput) {
    return this.classrooms.createAssignment(user, id, body)
  }

  @Post('classrooms/:id/assignments/generate')
  @HttpCode(HttpStatus.ACCEPTED)
  generateAssignment(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(generateAssignmentSchema)) body: GenerateAssignmentInput, @Req() req: FastifyRequest) {
    return this.classrooms.generateAssignment(user, id, body, req.id)
  }

  @Get('assignments/:id')
  getAssignment(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.classrooms.getAssignment(user, id)
  }

  @Patch('assignments/:id')
  updateAssignment(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(updateAssignmentSchema)) body: UpdateAssignmentInput) {
    return this.classrooms.updateAssignment(user, id, body)
  }

  @Delete('assignments/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteAssignment(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.classrooms.deleteAssignment(user, id)
  }

  @Post('assignments/:id/publish')
  publishAssignment(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.classrooms.publishAssignment(user, id, true)
  }

  @Post('assignments/:id/unpublish')
  unpublishAssignment(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.classrooms.publishAssignment(user, id, false)
  }

  @Post('assignments/:id/standards')
  linkStandards(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(linkStandardsSchema)) body: LinkStandardsInput) {
    return this.classrooms.linkStandards(user, id, body)
  }

  @Get('classrooms/:id/grade-categories')
  listCategories(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.classrooms.listCategories(user, id)
  }

  @Post('classrooms/:id/grade-categories')
  createCategory(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(gradeCategorySchema)) body: GradeCategoryInput) {
    return this.classrooms.createCategory(user, id, body)
  }

  @Patch('grade-categories/:id')
  updateCategory(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(updateGradeCategorySchema)) body: UpdateGradeCategoryInput) {
    return this.classrooms.updateCategory(user, id, body)
  }

  @Delete('grade-categories/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteCategory(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.classrooms.deleteCategory(user, id)
  }

  @Get('classrooms/:id/standards')
  listStandards(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.classrooms.listStandards(user, id)
  }

  @Post('classrooms/:id/standards')
  createStandard(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(learningStandardSchema)) body: LearningStandardInput) {
    return this.classrooms.createStandard(user, id, body)
  }

  @Post('classrooms/:id/standards/bulk')
  bulkStandards(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(bulkLearningStandardsSchema)) body: BulkLearningStandardsInput) {
    return this.classrooms.bulkStandards(user, id, body)
  }

  @Patch('standards/:id')
  updateStandard(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(updateLearningStandardSchema)) body: UpdateLearningStandardInput) {
    return this.classrooms.updateStandard(user, id, body)
  }

  @Delete('standards/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteStandard(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.classrooms.deleteStandard(user, id)
  }

  @Post('classrooms/:id/risk-scores/recompute')
  @HttpCode(HttpStatus.ACCEPTED)
  recomputeRisk(@CurrentUser() user: AuthUser, @Param('id') id: string, @Req() req: FastifyRequest) {
    return this.classrooms.recomputeClassRisk(user, id, req.id)
  }
}
