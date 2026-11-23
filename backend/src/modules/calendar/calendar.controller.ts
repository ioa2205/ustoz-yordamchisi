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
  Query,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  calendarEventsQuerySchema,
  calendarSeriesCreateSchema,
  calendarSeriesScopeQuerySchema,
  calendarSeriesUpdateSchema,
  createCalendarEventSchema,
  updateCalendarEventSchema,
  type CalendarEventItem,
  type CalendarEventsQuery,
  type CalendarEventsResponse,
  type CalendarSeriesCreateInput,
  type CalendarSeriesScopeQuery,
  type CalendarSeriesUpdateInput,
  type CreateCalendarEventInput,
  type UpdateCalendarEventInput,
} from '@app/zod-schemas/calendar'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { CalendarService } from './calendar.service.js'

@ApiTags('calendar')
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get('events')
  events(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(calendarEventsQuerySchema)) q: CalendarEventsQuery,
  ): Promise<CalendarEventsResponse> {
    return this.calendar.listEvents(user.userId, q)
  }

  @Post('events')
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createCalendarEventSchema)) body: CreateCalendarEventInput,
  ): Promise<CalendarEventItem> {
    return this.calendar.createEvent(user.userId, body)
  }

  @Patch('events/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateCalendarEventSchema)) body: UpdateCalendarEventInput,
  ): Promise<CalendarEventItem> {
    return this.calendar.updateEvent(user.userId, id, body)
  }

  @Delete('events/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.calendar.deleteEvent(user.userId, id)
  }

  @Post('series')
  createSeries(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(calendarSeriesCreateSchema)) body: CalendarSeriesCreateInput,
  ): Promise<{ seriesId: string; count: number }> {
    return this.calendar.createSeries(user.userId, body)
  }

  @Patch('series/:seriesId')
  updateSeries(
    @CurrentUser() user: AuthUser,
    @Param('seriesId') seriesId: string,
    @Query(new ZodValidationPipe(calendarSeriesScopeQuerySchema)) q: CalendarSeriesScopeQuery,
    @Body(new ZodValidationPipe(calendarSeriesUpdateSchema)) body: CalendarSeriesUpdateInput,
  ): Promise<{ count: number }> {
    return this.calendar.updateSeries(user.userId, seriesId, body, q.from)
  }

  @Delete('series/:seriesId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSeries(
    @CurrentUser() user: AuthUser,
    @Param('seriesId') seriesId: string,
    @Query(new ZodValidationPipe(calendarSeriesScopeQuerySchema)) q: CalendarSeriesScopeQuery,
  ): Promise<void> {
    await this.calendar.deleteSeries(user.userId, seriesId, q.from)
  }
}
