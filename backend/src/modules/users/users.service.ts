import { Injectable } from '@nestjs/common'
import type { Profile, UserIntegration, UserPreferences } from '@prisma/client'
import type {
  IntegrationResponse,
  PreferencesResponse,
  ProfileResponse,
  UpdatePreferencesInput,
  UpdateProfileInput,
} from '@app/zod-schemas/users'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { PrismaService } from '../../prisma/prisma.service.js'
import { AuthService } from '../auth/auth.service.js'
import { SessionService } from '../auth/services/session.service.js'
import { UsersRepository } from './users.repository.js'

@Injectable()
export class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
  ) {}

  async getProfile(userId: string): Promise<ProfileResponse> {
    const profile = await this.repo.findProfile(userId)
    if (!profile) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Profile not found',
      })
    }
    return this.serializeProfile(profile)
  }

  async updateProfile(
    userId: string,
    patch: UpdateProfileInput,
  ): Promise<ProfileResponse> {
    const existing = await this.repo.findProfile(userId)
    if (!existing) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Profile not found',
      })
    }
    const data: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined) data[k] = v
    }
    const updated = await this.repo.updateProfile(userId, data)
    return this.serializeProfile(updated)
  }

  async completeOnboarding(userId: string): Promise<ProfileResponse> {
    const profile = await this.repo.findProfile(userId)
    if (!profile) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Profile not found',
      })
    }
    const updated = await this.repo.completeOnboarding(userId)
    return this.serializeProfile(updated)
  }

  async getPreferences(userId: string): Promise<PreferencesResponse> {
    const prefs = await this.repo.findPreferences(userId)
    if (!prefs) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Preferences not found',
      })
    }
    return this.serializePreferences(prefs)
  }

  async updatePreferences(
    userId: string,
    patch: UpdatePreferencesInput,
  ): Promise<PreferencesResponse> {
    const existing = await this.repo.findPreferences(userId)
    if (!existing) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Preferences not found',
      })
    }
    // Merge JSON fields rather than overwriting: callers send a partial.
    const nextEmail =
      patch.emailNotifications !== undefined
        ? { ...(existing.emailNotifications as Record<string, unknown>), ...patch.emailNotifications }
        : undefined
    const nextPush =
      patch.pushNotifications !== undefined
        ? { ...(existing.pushNotifications as Record<string, unknown>), ...patch.pushNotifications }
        : undefined
    const consentChanged =
      patch.classScribeConsent !== undefined &&
      patch.classScribeConsent !== existing.classScribeConsent

    const updated = await this.repo.updatePreferences(userId, {
      ...(nextEmail ? { emailNotifications: nextEmail } : {}),
      ...(nextPush ? { pushNotifications: nextPush } : {}),
      ...(patch.classScribeConsent !== undefined
        ? { classScribeConsent: patch.classScribeConsent }
        : {}),
      ...(consentChanged
        ? { classScribeConsentAt: patch.classScribeConsent ? new Date() : null }
        : {}),
    })
    return this.serializePreferences(updated)
  }

  async listIntegrations(userId: string): Promise<IntegrationResponse[]> {
    const rows = await this.repo.listIntegrations(userId)
    return rows.map((row) => this.serializeIntegration(row))
  }

  /**
   * Soft-delete: stamp `deletedAt`, revoke all sessions so existing tokens
   * stop working. The user row remains for audit/DSR purposes (DSR purge
   * is Phase 11b).
   */
  async deleteSelf(userId: string): Promise<void> {
    await this.repo.softDelete(userId)
    // `auth.logoutAll` revokes Postgres rows but leaves Redis keys for
    // SessionService.revokeAllForUser to best-effort clean. JwtStrategy only
    // reads Redis, so we explicitly purge every live session here.
    const live = await this.prisma.session.findMany({
      where: { userId, revokedAt: null },
      select: { id: true },
    })
    await Promise.all(live.map((s) => this.sessions.revoke(s.id)))
    await this.auth.logoutAll(userId)
  }

  private serializeProfile(profile: Profile): ProfileResponse {
    return {
      userId: profile.userId,
      fullName: profile.fullName,
      avatarUrl: profile.avatarUrl,
      bio: profile.bio,
      subject: profile.subject,
      schoolName: profile.schoolName,
      experienceYears: profile.experienceYears,
      uiLocale: profile.uiLocale,
      theme: profile.theme,
      accentColor: profile.accentColor,
      onboardingCompletedAt: profile.onboardingCompletedAt?.toISOString() ?? null,
      updatedAt: profile.updatedAt.toISOString(),
    }
  }

  private serializePreferences(prefs: UserPreferences): PreferencesResponse {
    return {
      userId: prefs.userId,
      emailNotifications: (prefs.emailNotifications ?? {}) as PreferencesResponse['emailNotifications'],
      pushNotifications: (prefs.pushNotifications ?? {}) as PreferencesResponse['pushNotifications'],
      classScribeConsent: prefs.classScribeConsent,
      classScribeConsentAt: prefs.classScribeConsentAt?.toISOString() ?? null,
      updatedAt: prefs.updatedAt.toISOString(),
    }
  }

  private serializeIntegration(row: UserIntegration): IntegrationResponse {
    return {
      id: row.id,
      provider: row.provider as IntegrationResponse['provider'],
      externalId: row.externalId,
      isConnected: row.isConnected,
      lastSyncAt: row.lastSyncAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }
  }
}
