import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  createInterventionSchema,
  interventionNoteSchema,
  riskScoresQuerySchema,
  updateInterventionSchema,
  type CreateInterventionInput,
  type InterventionNoteInput,
  type RiskScoresQuery,
  type UpdateInterventionInput,
} from '@app/zod-schemas/academic'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { InterventionsService } from './interventions.service.js'

@ApiTags('interventions')
@Controller()
export class InterventionsController {
  constructor(private readonly interventions: InterventionsService) {}

  @Get('classrooms/:id/risk-scores')
  riskScores(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query(new ZodValidationPipe(riskScoresQuerySchema)) q: RiskScoresQuery) {
    return this.interventions.riskScores(user, id, q)
  }

  @Get('classrooms/:id/interventions')
  list(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.interventions.list(user, id)
  }

  @Post('classrooms/:id/interventions')
  create(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(createInterventionSchema)) body: CreateInterventionInput) {
    return this.interventions.create(user, id, body)
  }

  @Get('interventions/:id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.interventions.get(user, id)
  }

  @Patch('interventions/:id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(updateInterventionSchema)) body: UpdateInterventionInput) {
    return this.interventions.update(user, id, body)
  }

  @Delete('interventions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.interventions.delete(user, id)
  }

  @Post('students/:id/interventions/suggest')
  @HttpCode(HttpStatus.ACCEPTED)
  suggest(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.interventions.suggest(user, id)
  }

  @Post('interventions/:id/start')
  start(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.interventions.transition(user, id, 'start')
  }

  @Post('interventions/:id/complete')
  complete(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.interventions.transition(user, id, 'complete')
  }

  @Post('interventions/:id/dismiss')
  dismiss(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.interventions.transition(user, id, 'dismiss')
  }

  @Post('interventions/:id/notes')
  note(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodValidationPipe(interventionNoteSchema)) body: InterventionNoteInput) {
    return this.interventions.addNote(user, id, body)
  }
}
