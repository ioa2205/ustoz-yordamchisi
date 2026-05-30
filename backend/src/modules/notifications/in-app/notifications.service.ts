import { Injectable, Logger } from '@nestjs/common'
import { Prisma, type Notification as NotificationRow } from '@prisma/client'
import type {
  NotificationItem,
  NotificationListQuery,
  NotificationListResponse,
  NotificationType,
} from '@app/zod-schemas/notifications'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { emitUserRealtimeEvent } from '../../realtime/realtime-events.js'

export interface CreateNotificationInput {
  userId: string
  type: NotificationType | string
  title: string
  body?: string | null
  payload?: Record<string, unknown>
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name)

  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateNotificationInput): Promise<NotificationItem> {
    const row = await this.prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        payload: (input.payload ?? {}) as Prisma.InputJsonValue,
      },
    })
    const item = serialize(row)
    emitUserRealtimeEvent({
      userId: input.userId,
      event: 'notification:new',
      payload: { notification: item },
    })
    return item
  }

  async list(userId: string, q: NotificationListQuery): Promise<NotificationListResponse> {
    const cursor = q.cursor ? decodeCursor(q.cursor) : null
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(q.unreadOnly ? { readAt: null } : {}),
      ...(cursor
        ? {
            OR: [
              { createdAt: { lt: cursor.createdAt } },
              { createdAt: cursor.createdAt, id: { lt: cursor.id } },
            ],
          }
        : {}),
    }
    const [rows, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: q.limit + 1,
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ])

    const trimmed = rows.slice(0, q.limit)
    const last = trimmed[trimmed.length - 1]
    const hasMore = rows.length > q.limit
    return {
      items: trimmed.map(serialize),
      nextCursor: hasMore && last ? encodeCursor(last.createdAt, last.id) : null,
      unreadCount,
    }
  }

  async unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } })
  }

  async markRead(userId: string, id: string): Promise<NotificationItem> {
    const existing = await this.prisma.notification.findFirst({
      where: { id, userId },
    })
    if (!existing) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Notification not found',
      })
    }
    if (existing.readAt) return serialize(existing)
    const row = await this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    })
    emitUserRealtimeEvent({
      userId,
      event: 'notification:read',
      payload: { id },
    })
    return serialize(row)
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    })
    if (result.count > 0) {
      emitUserRealtimeEvent({
        userId,
        event: 'notification:read-all',
        payload: { updated: result.count },
      })
    }
    return { updated: result.count }
  }
}

function serialize(row: NotificationRow): NotificationItem {
  const payload = row.payload as unknown
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    payload:
      payload && typeof payload === 'object' && !Array.isArray(payload)
        ? (payload as Record<string, unknown>)
        : {},
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }
}

function encodeCursor(createdAt: Date, id: string): string {
  return Buffer.from(`${createdAt.toISOString()}|${id}`).toString('base64url')
}

function decodeCursor(raw: string): { createdAt: Date; id: string } | null {
  try {
    const [iso, id] = Buffer.from(raw, 'base64url').toString('utf8').split('|')
    if (!iso || !id) return null
    return { createdAt: new Date(iso), id }
  } catch {
    return null
  }
}
