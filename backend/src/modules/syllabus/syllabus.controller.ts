import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  createTopicSchema,
  createUnitSchema,
  reorderTopicsSchema,
  reorderUnitsSchema,
  type CreateTopicInput,
  type CreateUnitInput,
  type ReorderTopicsInput,
  type ReorderUnitsInput,
  type SyllabusResponse,
  type TopicResponse,
  type UnitResponse,
  updateTopicSchema,
  updateUnitSchema,
  type UpdateTopicInput,
  type UpdateUnitInput,
} from '@app/zod-schemas/library'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { SyllabusService } from './syllabus.service.js'

@ApiTags('syllabus')
@Controller()
export class SyllabusController {
  constructor(private readonly syllabus: SyllabusService) {}

  @Get('classrooms/:classroomId/syllabus')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('classroomId') classroomId: string,
  ): Promise<SyllabusResponse> {
    return this.syllabus.getForClassroom(user.userId, classroomId)
  }

  @Post('classrooms/:classroomId/syllabus/units')
  async createUnit(
    @CurrentUser() user: AuthUser,
    @Param('classroomId') classroomId: string,
    @Body(new ZodValidationPipe(createUnitSchema)) body: CreateUnitInput,
  ): Promise<UnitResponse> {
    return this.syllabus.createUnit(user.userId, classroomId, body)
  }

  @Patch('syllabus/units/reorder')
  async reorderUnits(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(reorderUnitsSchema)) body: ReorderUnitsInput,
  ): Promise<{ units: UnitResponse[] }> {
    const units = await this.syllabus.reorderUnits(user.userId, body)
    return { units }
  }

  @Patch('syllabus/topics/reorder')
  async reorderTopics(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(reorderTopicsSchema)) body: ReorderTopicsInput,
  ): Promise<{ topics: TopicResponse[] }> {
    const topics = await this.syllabus.reorderTopics(user.userId, body)
    return { topics }
  }

  @Patch('syllabus/units/:id')
  async updateUnit(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUnitSchema)) body: UpdateUnitInput,
  ): Promise<UnitResponse> {
    return this.syllabus.updateUnit(user.userId, id, body)
  }

  @Delete('syllabus/units/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteUnit(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.syllabus.deleteUnit(user.userId, id)
  }

  @Post('syllabus/units/:id/topics')
  async createTopic(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createTopicSchema)) body: CreateTopicInput,
  ): Promise<TopicResponse> {
    return this.syllabus.createTopic(user.userId, id, body)
  }

  @Patch('syllabus/topics/:id')
  async updateTopic(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateTopicSchema)) body: UpdateTopicInput,
  ): Promise<TopicResponse> {
    return this.syllabus.updateTopic(user.userId, id, body)
  }

  @Delete('syllabus/topics/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteTopic(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.syllabus.deleteTopic(user.userId, id)
  }
}
