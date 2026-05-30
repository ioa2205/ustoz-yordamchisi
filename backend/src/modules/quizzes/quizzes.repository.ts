import { Injectable } from '@nestjs/common'
import type { Prisma, Quiz } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service.js'

export interface ListQuizzesArgs {
  ownerId: string
  cursor?: string
  limit: number
  subject?: string
  gradeLevel?: string
  q?: string
  tags?: string[]
}

@Injectable()
export class QuizzesRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(args: ListQuizzesArgs): Promise<Quiz[]> {
    const where: Prisma.QuizWhereInput = {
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
    return this.prisma.quiz.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: args.limit + 1,
      ...(args.cursor ? { cursor: { id: args.cursor }, skip: 1 } : {}),
    })
  }

  findById(ownerId: string, id: string): Promise<Quiz | null> {
    return this.prisma.quiz.findFirst({ where: { id, ownerId, deletedAt: null } })
  }

  create(data: Prisma.QuizUncheckedCreateInput): Promise<Quiz> {
    return this.prisma.quiz.create({ data })
  }

  update(id: string, data: Prisma.QuizUpdateInput): Promise<Quiz> {
    return this.prisma.quiz.update({ where: { id }, data })
  }

  softDelete(id: string): Promise<Quiz> {
    return this.prisma.quiz.update({ where: { id }, data: { deletedAt: new Date() } })
  }
}
