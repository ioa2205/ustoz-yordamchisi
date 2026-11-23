import { Injectable } from '@nestjs/common'
import { AuthProvider, Prisma, Role, User, UserStatus } from '@prisma/client'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { DEFAULT_SCHOOL_ID, ensureDefaultSchool } from './default-school.js'

export type UserWithProfile = Prisma.UserGetPayload<{
  include: { profile: true }
}>

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(userId: string): Promise<UserWithProfile | null> {
    return this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      include: { profile: true },
    })
  }

  findByEmail(email: string): Promise<UserWithProfile | null> {
    return this.prisma.user.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null },
      include: { profile: true },
    })
  }

  findByGoogleId(googleId: string): Promise<UserWithProfile | null> {
    return this.prisma.user.findFirst({
      where: { googleId, deletedAt: null },
      include: { profile: true },
    })
  }

  findByPhone(phoneE164: string): Promise<UserWithProfile | null> {
    return this.prisma.user.findFirst({
      where: { phoneE164, deletedAt: null },
      include: { profile: true },
    })
  }

  /**
   * Create a passwordless, phone-verified account. `email` is a required unique
   * column, so phone-only users get a stable reserved synthetic address derived
   * from their digits; they can set a real email later from their profile.
   */
  async createPhoneUser(input: { phoneE164: string; fullName: string }): Promise<UserWithProfile> {
    const digits = input.phoneE164.replace(/\D/g, '')
    await ensureDefaultSchool(this.prisma)
    return this.prisma.user.create({
      data: {
        schoolId: DEFAULT_SCHOOL_ID,
        email: `${digits}@phone.ustozyordamchisi.uz`,
        passwordHash: null,
        authProvider: AuthProvider.PHONE,
        phoneE164: input.phoneE164,
        phoneVerifiedAt: new Date(),
        status: UserStatus.ACTIVE,
        profile: { create: { fullName: input.fullName } },
        preferences: { create: {} },
      },
      include: { profile: true },
    })
  }

  async createWithProfile(input: {
    email: string
    passwordHash: string | null
    googleId?: string | null
    authProvider: AuthProvider
    fullName: string
    emailVerifiedAt?: Date | null
  }): Promise<UserWithProfile> {
    await ensureDefaultSchool(this.prisma)
    return this.prisma.user.create({
      data: {
        schoolId: DEFAULT_SCHOOL_ID,
        email: input.email.toLowerCase(),
        passwordHash: input.passwordHash,
        googleId: input.googleId ?? null,
        authProvider: input.authProvider,
        emailVerifiedAt: input.emailVerifiedAt ?? null,
        status: UserStatus.ACTIVE,
        profile: { create: { fullName: input.fullName } },
        preferences: { create: {} },
      },
      include: { profile: true },
    })
  }

  async updateLastLogin(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date() },
    })
  }

  async setGoogleLink(userId: string, googleId: string): Promise<UserWithProfile> {
    return this.prisma.user.update({
      where: { id: userId },
      data: { googleId, authProvider: AuthProvider.GOOGLE },
      include: { profile: true },
    })
  }

  async setPasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    })
  }

  async setPasswordHashAndVerifyEmail(
    userId: string,
    passwordHash: string,
    markVerified: boolean,
  ): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: markVerified ? { passwordHash, emailVerifiedAt: new Date() } : { passwordHash },
    })
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id: userId, deletedAt: null, emailVerifiedAt: null },
      data: { emailVerifiedAt: new Date() },
    })
  }

  async linkPhone(userId: string, phoneE164: string): Promise<User> {
    return this.prisma.user.update({
      where: { id: userId },
      data: { phoneE164, phoneVerifiedAt: new Date() },
    })
  }

  /** Phase 11b admin: update mutable account fields (role / status). */
  async adminUpdate(
    userId: string,
    data: { role?: Role; status?: UserStatus },
  ): Promise<UserWithProfile> {
    return this.prisma.user.update({
      where: { id: userId },
      data,
      include: { profile: true },
    })
  }
}
