import { Injectable } from '@nestjs/common'
import type { Prisma } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service.js'

export type ClassScribeTx = Omit<
  PrismaService,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>

export const classSessionInclude = {
  classroom: { select: { id: true, name: true, subject: true, gradeLevel: true } },
  consents: true,
  bookmarks: true,
  summaries: true,
} satisfies Prisma.ClassSessionInclude

@Injectable()
export class ClassScribeRepository {
  constructor(public readonly prisma: PrismaService) {}

  findOwnedSession(teacherId: string, sessionId: string) {
    return this.prisma.classSession.findFirst({
      where: { id: sessionId, teacherId },
      include: classSessionInclude,
    })
  }

  findOwnedSessionLean(teacherId: string, sessionId: string) {
    return this.prisma.classSession.findFirst({
      where: { id: sessionId, teacherId },
    })
  }

  transcriptCount(sessionId: string) {
    return this.prisma.transcriptChunk.count({ where: { sessionId } })
  }
}
