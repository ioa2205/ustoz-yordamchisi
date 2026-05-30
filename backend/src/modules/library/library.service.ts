import { Injectable } from '@nestjs/common'
import { Prisma, type LibraryFavorite } from '@prisma/client'
import type {
  FavoriteRequest,
  LibraryItemType,
  LibraryQuery,
  LibrarySummary,
} from '@app/zod-schemas/library'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { PrismaService } from '../../prisma/prisma.service.js'

interface BaseRow {
  id: string
  title: string
  subject: string
  gradeLevel: string | null
  tags: string[]
  createdAt: Date
  updatedAt: Date
}

@Injectable()
export class LibraryService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Per-type pagination merged client-side. For each type we over-fetch by
   * `limit + 1` and then sort the union by `updatedAt desc`. Cursor is the
   * encoded last item's `updatedAt|id`. This is intentionally simple for v1;
   * if a single user crosses ~10k items we'll switch to a materialized view.
   */
  async list(
    userId: string,
    q: LibraryQuery,
  ): Promise<{ items: LibrarySummary[]; nextCursor: string | null }> {
    const cursor = q.cursor ? decodeCursor(q.cursor) : null
    const types: LibraryItemType[] = q.type ? [q.type] : ['LESSON_PLAN', 'RESOURCE', 'PRESENTATION', 'QUIZ']

    const favorites = await this.prisma.libraryFavorite.findMany({
      where: { userId, ...(q.type ? { itemType: q.type } : {}) },
    })
    const favSetByType = new Map<LibraryItemType, Set<string>>()
    for (const t of types) favSetByType.set(t, new Set())
    for (const f of favorites) {
      favSetByType.get(f.itemType as LibraryItemType)?.add(f.itemId)
    }

    const wantsFavoritesOnly = q.favoritesOnly === true

    const perType = q.limit + 1
    const all: LibrarySummary[] = []

    for (const t of types) {
      const ids = wantsFavoritesOnly ? [...(favSetByType.get(t) ?? [])] : undefined
      if (wantsFavoritesOnly && (!ids || ids.length === 0)) continue
      const rows = await this.fetchByType(t, {
        ownerId: userId,
        cursor,
        limit: perType,
        ...(ids !== undefined ? { ids } : {}),
        ...(q.subject !== undefined ? { subject: q.subject } : {}),
        ...(q.gradeLevel !== undefined ? { gradeLevel: q.gradeLevel } : {}),
        ...(q.q !== undefined ? { qstr: q.q } : {}),
        ...(q.tags !== undefined ? { tags: q.tags } : {}),
      })
      const favs = favSetByType.get(t) ?? new Set()
      for (const row of rows) {
        all.push({
          id: row.id,
          type: t,
          title: row.title,
          subject: row.subject,
          gradeLevel: row.gradeLevel,
          tags: row.tags,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
          isFavorite: favs.has(row.id),
          thumbnailUrl: (row as { thumbnailUrl?: string | null }).thumbnailUrl ?? null,
        })
      }
    }

    all.sort((a, b) => {
      if (a.updatedAt === b.updatedAt) return a.id < b.id ? 1 : -1
      return a.updatedAt < b.updatedAt ? 1 : -1
    })

    const trimmed = all.slice(0, q.limit)
    const hasMore = all.length > q.limit
    const last = trimmed[trimmed.length - 1]
    const nextCursor = hasMore && last ? encodeCursor(last.updatedAt, last.id) : null
    return { items: trimmed, nextCursor }
  }

  async favorite(userId: string, body: FavoriteRequest): Promise<{ favoritedAt: string }> {
    await this.assertItemExists(userId, body.type, body.itemId)
    const row = await this.prisma.libraryFavorite.upsert({
      where: { userId_itemId: { userId, itemId: body.itemId } },
      create: { userId, itemId: body.itemId, itemType: body.type },
      update: { itemType: body.type },
    })
    return { favoritedAt: row.createdAt.toISOString() }
  }

  async unfavorite(userId: string, type: LibraryItemType, itemId: string): Promise<void> {
    try {
      await this.prisma.libraryFavorite.delete({
        where: { userId_itemId: { userId, itemId } },
      })
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
        // already absent — idempotent
        return
      }
      throw err
    }
  }

  private async fetchByType(
    type: LibraryItemType,
    args: {
      ownerId: string
      ids?: string[]
      cursor: { updatedAt: Date; id: string } | null
      limit: number
      subject?: string
      gradeLevel?: string
      qstr?: string
      tags?: string[]
    },
  ): Promise<(BaseRow & { thumbnailUrl?: string | null })[]> {
    // `qstr` and `cursor` each contribute an OR clause; we AND them together
    // so the final predicate is `text match AND older than cursor`.
    const conditions: object[] = []
    if (args.qstr) {
      conditions.push({
        OR: [
          { title: { contains: args.qstr, mode: 'insensitive' } },
          { subject: { contains: args.qstr, mode: 'insensitive' } },
        ],
      })
    }
    if (args.cursor) {
      conditions.push({
        OR: [
          { updatedAt: { lt: args.cursor.updatedAt } },
          { updatedAt: args.cursor.updatedAt, id: { lt: args.cursor.id } },
        ],
      })
    }
    const where: Record<string, unknown> = {
      ownerId: args.ownerId,
      deletedAt: null,
    }
    if (args.ids) where.id = { in: args.ids }
    if (args.subject) where.subject = { equals: args.subject, mode: 'insensitive' }
    if (args.gradeLevel) where.gradeLevel = args.gradeLevel
    if (args.tags && args.tags.length) where.tags = { hasSome: args.tags }
    if (conditions.length) where.AND = conditions

    const select = {
      id: true,
      title: true,
      subject: true,
      gradeLevel: true,
      tags: true,
      createdAt: true,
      updatedAt: true,
    } as const

    switch (type) {
      case 'LESSON_PLAN':
        return this.prisma.lessonPlan.findMany({
          where: where as Prisma.LessonPlanWhereInput,
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          take: args.limit,
          select,
        })
      case 'RESOURCE':
        return this.prisma.resource.findMany({
          where: where as Prisma.ResourceWhereInput,
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          take: args.limit,
          select,
        })
      case 'PRESENTATION':
        return this.prisma.presentation.findMany({
          where: where as Prisma.PresentationWhereInput,
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          take: args.limit,
          select: { ...select, thumbnailUrl: true },
        })
      case 'QUIZ':
        return this.prisma.quiz.findMany({
          where: where as Prisma.QuizWhereInput,
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          take: args.limit,
          select,
        })
    }
  }

  private async assertItemExists(
    ownerId: string,
    type: LibraryItemType,
    itemId: string,
  ): Promise<void> {
    let exists: { id: string } | null = null
    switch (type) {
      case 'LESSON_PLAN':
        exists = await this.prisma.lessonPlan.findFirst({
          where: { id: itemId, ownerId, deletedAt: null },
          select: { id: true },
        })
        break
      case 'RESOURCE':
        exists = await this.prisma.resource.findFirst({
          where: { id: itemId, ownerId, deletedAt: null },
          select: { id: true },
        })
        break
      case 'PRESENTATION':
        exists = await this.prisma.presentation.findFirst({
          where: { id: itemId, ownerId, deletedAt: null },
          select: { id: true },
        })
        break
      case 'QUIZ':
        exists = await this.prisma.quiz.findFirst({
          where: { id: itemId, ownerId, deletedAt: null },
          select: { id: true },
        })
        break
    }
    if (!exists) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Library item not found',
      })
    }
  }
}

function encodeCursor(updatedAt: string, id: string): string {
  return Buffer.from(`${updatedAt}|${id}`).toString('base64url')
}

function decodeCursor(raw: string): { updatedAt: Date; id: string } | null {
  try {
    const [iso, id] = Buffer.from(raw, 'base64url').toString('utf8').split('|')
    if (!iso || !id) return null
    return { updatedAt: new Date(iso), id }
  } catch {
    return null
  }
}

export type _UnusedHelperReference = LibraryFavorite
