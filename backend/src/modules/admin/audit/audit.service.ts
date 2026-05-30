import { Injectable } from '@nestjs/common'
import type { AdminAuditLog, Prisma } from '@prisma/client'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { decodeCursor, encodeCursor } from '../common/cursor.js'
import type { AuditFilter, AuditSearchQuery } from './audit.schemas.js'
import type {
  AdminAuditActionCount,
  AdminAuditEntry,
  AdminAuditSearchResult,
} from './audit.types.js'

/**
 * Read-side of the audit log. The write-side (`AuditService`) is append-only;
 * this service never mutates rows.
 */
@Injectable()
export class AuditQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: AuditSearchQuery): Promise<AdminAuditSearchResult> {
    const where = this.buildWhere(query)
    const cursor = query.cursor ? decodeCursor(query.cursor) : null
    const rows = await this.prisma.adminAuditLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...(cursor ? { cursor: { id: cursor.id }, skip: 1 } : {}),
    })
    const hasMore = rows.length > query.limit
    const page = rows.slice(0, query.limit)
    const last = page.at(-1)
    return {
      data: page.map((r) => this.serialize(r)),
      pageInfo: {
        nextCursor: hasMore && last ? encodeCursor(last.createdAt, last.id) : null,
      },
    }
  }

  async getById(id: string): Promise<AdminAuditEntry> {
    const row = await this.prisma.adminAuditLog.findUnique({ where: { id } })
    if (!row) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Audit entry not found',
      })
    }
    return this.serialize(row)
  }

  async actionCounts(): Promise<AdminAuditActionCount[]> {
    const grouped = await this.prisma.adminAuditLog.groupBy({
      by: ['action'],
      _count: { _all: true },
      orderBy: { _count: { action: 'desc' } },
    })
    return grouped.map((g) => ({ action: g.action, count: g._count._all }))
  }

  /** Translate an audit filter into a Prisma `where` — shared by search + export. */
  buildWhere(filter: AuditFilter): Prisma.AdminAuditLogWhereInput {
    const where: Prisma.AdminAuditLogWhereInput = {}
    if (filter.adminId) where.adminId = filter.adminId
    if (filter.action) {
      where.action = filter.action.endsWith('*')
        ? { startsWith: filter.action.slice(0, -1) }
        : filter.action
    }
    if (filter.targetType) where.targetType = filter.targetType
    if (filter.targetId) where.targetId = filter.targetId
    if (filter.impersonating !== undefined) {
      where.impersonating = filter.impersonating ? { not: null } : null
    }
    if (filter.from || filter.to) {
      where.createdAt = {
        ...(filter.from ? { gte: filter.from } : {}),
        ...(filter.to ? { lte: filter.to } : {}),
      }
    }
    if (filter.q) {
      where.OR = [
        { reason: { contains: filter.q, mode: 'insensitive' } },
        { action: { contains: filter.q, mode: 'insensitive' } },
        { before: { string_contains: filter.q } },
        { after: { string_contains: filter.q } },
      ]
    }
    return where
  }

  private serialize(row: AdminAuditLog): AdminAuditEntry {
    return {
      id: row.id,
      adminId: row.adminId,
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      before: row.before ?? null,
      after: row.after ?? null,
      reason: row.reason,
      impersonating: row.impersonating,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      requestId: row.requestId,
      createdAt: row.createdAt.toISOString(),
    }
  }
}
