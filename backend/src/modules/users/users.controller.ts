import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  updatePreferencesSchema,
  updateProfileSchema,
  type IntegrationResponse,
  type PreferencesResponse,
  type ProfileResponse,
  type UpdatePreferencesInput,
  type UpdateProfileInput,
} from '@app/zod-schemas/users'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { AuthService } from '../auth/auth.service.js'
import type { AuthResultUser } from '../auth/auth.types.js'
import { UsersService } from './users.service.js'

// `ZodValidationPipe` is scoped to `@Body(...)` rather than the route — at the
// method level the pipe would also see `@CurrentUser()` params (which carry the
// AuthUser shape) and reject them as unknown keys against a strict body schema.
@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly auth: AuthService,
  ) {}

  @Get('me')
  async me(@CurrentUser() user: AuthUser): Promise<{ user: AuthResultUser }> {
    const loaded = await this.auth.getUserById(user.userId)
    if (!loaded) {
      throw new BusinessException({
        status: 401,
        code: ErrorCodes.UNAUTHORIZED,
        message: 'User not found',
      })
    }
    return { user: this.auth.serializeUser(loaded) }
  }

  @Get('me/profile')
  async getProfile(@CurrentUser() user: AuthUser): Promise<ProfileResponse> {
    return this.users.getProfile(user.userId)
  }

  @Patch('me/profile')
  async updateProfile(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: UpdateProfileInput,
  ): Promise<ProfileResponse> {
    return this.users.updateProfile(user.userId, body)
  }

  @Patch('me/profile/complete-onboarding')
  async completeOnboarding(
    @CurrentUser() user: AuthUser,
  ): Promise<ProfileResponse> {
    return this.users.completeOnboarding(user.userId)
  }

  @Get('me/preferences')
  async getPreferences(
    @CurrentUser() user: AuthUser,
  ): Promise<PreferencesResponse> {
    return this.users.getPreferences(user.userId)
  }

  @Patch('me/preferences')
  async updatePreferences(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updatePreferencesSchema)) body: UpdatePreferencesInput,
  ): Promise<PreferencesResponse> {
    return this.users.updatePreferences(user.userId, body)
  }

  @Get('me/integrations')
  async listIntegrations(
    @CurrentUser() user: AuthUser,
  ): Promise<{ integrations: IntegrationResponse[] }> {
    const integrations = await this.users.listIntegrations(user.userId)
    return { integrations }
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSelf(@CurrentUser() user: AuthUser): Promise<void> {
    await this.users.deleteSelf(user.userId)
  }
}
