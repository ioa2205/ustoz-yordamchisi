import { Injectable } from '@nestjs/common'
import { Session } from '@prisma/client'
import { PrismaService } from '../../../prisma/prisma.service.js'

@Injectable()
export class SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(input: {
    id: string
    userId: string
    userAgent?: string | null
    ipAddress?: string | null
  }): Promise<Session> {
    return this.prisma.session.create({
      data: {
        id: input.id,
        userId: input.userId,
        userAgent: input.userAgent ?? null,
        ipAddress: input.ipAddress ?? null,
      },
    })
  }

  findById(id: string): Promise<Session | null> {
    return this.prisma.session.findUnique({ where: { id } })
  }

  async touch(id: string): Promise<void> {
    await this.prisma.session.update({
      where: { id },
      data: { lastSeenAt: new Date() },
    })
  }

  async revoke(id: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  /** Live (non-revoked) session ids for a user — used to purge Redis keys. */
  async findLiveIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.session.findMany({
      where: { userId, revokedAt: null },
      select: { id: true },
    })
    return rows.map((r) => r.id)
  }

  /** All sessions for a user, newest first — admin session inspector. */
  findAllForUser(userId: string): Promise<Session[]> {
    return this.prisma.session.findMany({
      where: { userId },
      orderBy: { lastSeenAt: 'desc' },
    })
  }
}
