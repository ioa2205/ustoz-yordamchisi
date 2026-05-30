import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type { ContactMessageInput } from '@app/zod-schemas/contact'
import { PrismaService } from '../../prisma/prisma.service.js'
import { EnvService } from '../../config/env.service.js'
import { EmailProducer } from '../jobs/producers/email.producer.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { encodeCursor, decodeCursor } from '../admin/common/cursor.js'
import { TurnstileService } from './turnstile.service.js'
import type {
  AdminContactMessage,
  AdminContactMessageList,
  ContactMessagesQuery,
} from './contact.types.js'

const DEFAULT_LIMIT = 20

@Injectable()
export class ContactService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
    private readonly email: EmailProducer,
    private readonly turnstile: TurnstileService,
  ) {}

  /** Public: verify Turnstile, persist the message, notify the sales inbox. */
  async submit(
    input: ContactMessageInput,
    token: string | undefined,
    ip?: string,
  ): Promise<{ id: number }> {
    const verified = await this.turnstile.verify(token, ip)
    if (!verified) {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.TURNSTILE_FAILED,
        message: 'Could not verify that you are human. Please try again.',
      })
    }

    const record = await this.prisma.contactMessage.create({
      data: {
        name: input.name,
        email: input.email,
        subject: input.subject ?? null,
        body: input.message,
      },
      select: { id: true, name: true, email: true, subject: true, body: true },
    })

    await this.email.enqueue({
      userId: 'system',
      to: this.env.get('SALES_INBOX_EMAIL'),
      template: 'contact-message',
      topic: 'contact',
      props: {
        name: record.name,
        email: record.email,
        subject: record.subject ?? '',
        message: record.body,
        url: `mailto:${record.email}`,
      },
    })

    return { id: record.id }
  }

  /** Admin: keyset-paginated list, newest first. */
  async list(query: ContactMessagesQuery): Promise<AdminContactMessageList> {
    const limit = query.limit ?? DEFAULT_LIMIT
    const cursor = query.cursor ? decodeCursor(query.cursor) : null

    const where: Prisma.ContactMessageWhereInput = {}
    if (query.unread) where.isRead = false
    if (cursor) {
      const at = new Date(cursor.at)
      const id = Number(cursor.id)
      where.OR = [{ createdAt: { lt: at } }, { createdAt: at, id: { lt: id } }]
    }

    const rows = await this.prisma.contactMessage.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    })

    const hasMore = rows.length > limit
    const page = hasMore ? rows.slice(0, limit) : rows
    const last = page[page.length - 1]
    const nextCursor = hasMore && last ? encodeCursor(last.createdAt, String(last.id)) : null

    return { data: page.map(toDto), pageInfo: { nextCursor } }
  }

  /** Admin: mark a message read. */
  async markRead(id: string): Promise<AdminContactMessage> {
    const pk = Number.parseInt(id, 10)
    if (!Number.isInteger(pk)) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Contact message not found',
      })
    }
    const existing = await this.prisma.contactMessage.findUnique({ where: { id: pk } })
    if (!existing) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Contact message not found',
      })
    }
    const updated = await this.prisma.contactMessage.update({
      where: { id: pk },
      data: { isRead: true },
    })
    return toDto(updated)
  }
}

function toDto(row: {
  id: number
  name: string
  email: string
  subject: string | null
  body: string
  isRead: boolean
  createdAt: Date
}): AdminContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    subject: row.subject,
    message: row.body,
    read: row.isRead,
    createdAt: row.createdAt.toISOString(),
  }
}
