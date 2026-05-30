import { Injectable } from '@nestjs/common'
import type { Prisma, Resource } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service.js'

export interface ListResourcesArgs {
  ownerId: string
  cursor?: string
  limit: number
  subject?: string
  gradeLevel?: string
  q?: string
  tags?: string[]
}

@Injectable()
export class ResourcesRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(args: ListResourcesArgs): Promise<Resource[]> {
    const where: Prisma.ResourceWhereInput = {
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
    return this.prisma.resource.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: args.limit + 1,
      ...(args.cursor ? { cursor: { id: args.cursor }, skip: 1 } : {}),
    })
  }

  findById(ownerId: string, id: string): Promise<Resource | null> {
    return this.prisma.resource.findFirst({ where: { id, ownerId, deletedAt: null } })
  }

  create(data: Prisma.ResourceUncheckedCreateInput): Promise<Resource> {
    return this.prisma.resource.create({ data })
  }

  update(id: string, data: Prisma.ResourceUpdateInput): Promise<Resource> {
    return this.prisma.resource.update({ where: { id }, data })
  }

  softDelete(id: string): Promise<Resource> {
    return this.prisma.resource.update({ where: { id }, data: { deletedAt: new Date() } })
  }
}
