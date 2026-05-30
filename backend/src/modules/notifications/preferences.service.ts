import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service.js'

@Injectable()
export class NotificationPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async allowsEmail(userId: string, topic = 'default'): Promise<boolean> {
    if (userId === 'system') return true
    const prefs = await this.prisma.userPreferences.findUnique({ where: { userId } })
    const email = (prefs?.emailNotifications ?? {}) as Record<string, unknown>
    if (email.unsubscribed === true || email.bounced === true) return false
    if (email[topic] === false) return false
    return true
  }

  async allowsSms(userId: string, topic = 'default'): Promise<boolean> {
    if (userId === 'system') return true
    const prefs = await this.prisma.userPreferences.findUnique({ where: { userId } })
    const push = (prefs?.pushNotifications ?? {}) as Record<string, unknown>
    if (push.unsubscribed === true) return false
    if (push[topic] === false) return false
    return true
  }

  async markEmailBounced(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email }, select: { id: true } })
    if (!user) return
    const prefs = await this.prisma.userPreferences.findUnique({ where: { userId: user.id } })
    const current = (prefs?.emailNotifications ?? {}) as Record<string, unknown>
    await this.prisma.userPreferences.upsert({
      where: { userId: user.id },
      create: { userId: user.id, emailNotifications: { ...current, bounced: true } },
      update: { emailNotifications: { ...current, bounced: true } },
    })
  }
}
