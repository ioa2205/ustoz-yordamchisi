import { Injectable } from '@nestjs/common'
import type { Prisma, Profile, UserIntegration, UserPreferences } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service.js'

export type ProfileWithUserId = Profile

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findProfile(userId: string): Promise<Profile | null> {
    return this.prisma.profile.findUnique({ where: { userId } })
  }

  updateProfile(userId: string, data: Prisma.ProfileUpdateInput): Promise<Profile> {
    return this.prisma.profile.update({ where: { userId }, data })
  }

  completeOnboarding(userId: string): Promise<Profile> {
    return this.prisma.profile.update({
      where: { userId },
      data: { onboardingCompletedAt: new Date() },
    })
  }

  findPreferences(userId: string): Promise<UserPreferences | null> {
    return this.prisma.userPreferences.findUnique({ where: { userId } })
  }

  updatePreferences(
    userId: string,
    data: Prisma.UserPreferencesUpdateInput,
  ): Promise<UserPreferences> {
    return this.prisma.userPreferences.update({ where: { userId }, data })
  }

  listIntegrations(userId: string): Promise<UserIntegration[]> {
    return this.prisma.userIntegration.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    })
  }

  softDelete(userId: string): Promise<void> {
    return this.prisma.user
      .update({
        where: { id: userId },
        data: { deletedAt: new Date() },
      })
      .then(() => undefined)
  }
}
