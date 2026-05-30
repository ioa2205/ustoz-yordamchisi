import { Injectable } from '@nestjs/common'
import type { Prisma, Presentation } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service.js'

export interface ListPresentationsArgs {
  ownerId: string
  cursor?: string
  limit: number
  subject?: string
  gradeLevel?: string
  q?: string
  tags?: string[]
}

@Injectable()
export class PresentationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(args: ListPresentationsArgs): Promise<Presentation[]> {
    const where: Prisma.PresentationWhereInput = {
      ownerId: args.ownerId,
      deletedAt: null,
      ...(args.subject ? { subject: { equals: args.subject, mode: 'insensitive' } } : {}),
      ...(args.gradeLevel ? { gradeLevel: args.gradeLevel } : {}),
      ...(args.tags && args.tags.length ? { tags: { hasSome: args.tags } } : {}),
      ...(args.q
        ? {
            OR: [
              { title: { contains: args.q, mode: 'insensitive' } },
              { subject: { contains: args.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    }
    return this.prisma.presentation.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: args.limit + 1,
      ...(args.cursor ? { cursor: { id: args.cursor }, skip: 1 } : {}),
    })
  }

  findById(ownerId: string, id: string): Promise<Presentation | null> {
    return this.prisma.presentation.findFirst({ where: { id, ownerId, deletedAt: null } })
  }

  create(data: Prisma.PresentationUncheckedCreateInput): Promise<Presentation> {
    return this.prisma.presentation.create({ data })
  }

  update(id: string, data: Prisma.PresentationUpdateInput): Promise<Presentation> {
    return this.prisma.presentation.update({ where: { id }, data })
  }

  softDelete(id: string): Promise<Presentation> {
    return this.prisma.presentation.update({ where: { id }, data: { deletedAt: new Date() } })
  }
}
