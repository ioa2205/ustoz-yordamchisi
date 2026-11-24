import { Injectable } from '@nestjs/common'
import { Prisma, type Classroom, type SyllabusTopic, type SyllabusUnit } from '@prisma/client'
import type {
  CreateTopicInput,
  CreateUnitInput,
  ReorderTopicsInput,
  ReorderUnitsInput,
  SyllabusResponse,
  TopicResponse,
  UnitResponse,
  UpdateTopicInput,
  UpdateUnitInput,
} from '@app/zod-schemas/library'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { PrismaService } from '../../prisma/prisma.service.js'

@Injectable()
export class SyllabusService {
  constructor(private readonly prisma: PrismaService) {}

  async getForClassroom(teacherId: string, classroomId: string): Promise<SyllabusResponse> {
    await this.requireClassroomOwned(teacherId, classroomId)
    const units = await this.prisma.syllabusUnit.findMany({
      where: { classroomId },
      orderBy: { order: 'asc' },
      include: { topics: { orderBy: { order: 'asc' } } },
    })
    return {
      units: units.map((u) => ({
        ...serializeUnit(u),
        topics: u.topics.map(serializeTopic),
      })),
    }
  }

  async createUnit(
    teacherId: string,
    classroomId: string,
    input: CreateUnitInput,
  ): Promise<UnitResponse> {
    await this.requireClassroomOwned(teacherId, classroomId)
    // Append to end: next order is current max + 1.
    const last = await this.prisma.syllabusUnit.findFirst({
      where: { classroomId },
      orderBy: { order: 'desc' },
      select: { order: true },
    })
    const created = await this.prisma.syllabusUnit.create({
      data: {
        classroomId,
        title: input.title,
        description: input.description ?? null,
        order: (last?.order ?? -1) + 1,
      },
    })
    return serializeUnit(created)
  }

  async updateUnit(teacherId: string, unitId: string, patch: UpdateUnitInput): Promise<UnitResponse> {
    const unit = await this.requireUnit(teacherId, unitId)
    const data: Prisma.SyllabusUnitUpdateInput = {}
    if (patch.title !== undefined) data.title = patch.title
    if (patch.description !== undefined) data.description = patch.description
    const updated = await this.prisma.syllabusUnit.update({ where: { id: unit.id }, data })
    return serializeUnit(updated)
  }

  async deleteUnit(teacherId: string, unitId: string): Promise<void> {
    const unit = await this.requireUnit(teacherId, unitId)
    await this.prisma.syllabusUnit.delete({ where: { id: unit.id } })
  }

  async createTopic(
    teacherId: string,
    unitId: string,
    input: CreateTopicInput,
  ): Promise<TopicResponse> {
    const unit = await this.requireUnit(teacherId, unitId)
    const last = await this.prisma.syllabusTopic.findFirst({
      where: { unitId: unit.id },
      orderBy: { order: 'desc' },
      select: { order: true },
    })
    const created = await this.prisma.syllabusTopic.create({
      data: {
        unitId: unit.id,
        title: input.title,
        description: input.description ?? null,
        order: (last?.order ?? -1) + 1,
      },
    })
    return serializeTopic(created)
  }

  async updateTopic(
    teacherId: string,
    topicId: string,
    patch: UpdateTopicInput,
  ): Promise<TopicResponse> {
    const topic = await this.requireTopic(teacherId, topicId)
    const data: Prisma.SyllabusTopicUpdateInput = {}
    if (patch.title !== undefined) data.title = patch.title
    if (patch.description !== undefined) data.description = patch.description
    const updated = await this.prisma.syllabusTopic.update({ where: { id: topic.id }, data })
    return serializeTopic(updated)
  }

  async deleteTopic(teacherId: string, topicId: string): Promise<void> {
    const topic = await this.requireTopic(teacherId, topicId)
    await this.prisma.syllabusTopic.delete({ where: { id: topic.id } })
  }

  async reorderUnits(teacherId: string, input: ReorderUnitsInput): Promise<UnitResponse[]> {
    await this.requireClassroomOwned(teacherId, input.classroomId)
    const existing = await this.prisma.syllabusUnit.findMany({
      where: { classroomId: input.classroomId },
      select: { id: true },
    })
    assertCompleteReorder(
      existing.map((u) => u.id),
      input.unitIds,
    )
    // Callback form: createTenantPrisma returns Promise (not PrismaPromise), so array $transaction throws.
    const updated = await this.prisma.$transaction(async (tx) => {
      const rows: SyllabusUnit[] = []
      for (const [idx, id] of input.unitIds.entries()) {
        rows.push(await tx.syllabusUnit.update({ where: { id }, data: { order: idx } }))
      }
      return rows
    })
    return updated.map(serializeUnit)
  }

  async reorderTopics(teacherId: string, input: ReorderTopicsInput): Promise<TopicResponse[]> {
    const unit = await this.requireUnit(teacherId, input.unitId)
    const existing = await this.prisma.syllabusTopic.findMany({
      where: { unitId: unit.id },
      select: { id: true },
    })
    assertCompleteReorder(
      existing.map((t) => t.id),
      input.topicIds,
    )
    const updated = await this.prisma.$transaction(async (tx) => {
      const rows: SyllabusTopic[] = []
      for (const [idx, id] of input.topicIds.entries()) {
        rows.push(await tx.syllabusTopic.update({ where: { id }, data: { order: idx } }))
      }
      return rows
    })
    return updated.map(serializeTopic)
  }

  private async requireClassroomOwned(teacherId: string, classroomId: string): Promise<Classroom> {
    const cls = await this.prisma.classroom.findFirst({
      where: { id: classroomId, teacherId, deletedAt: null },
    })
    if (!cls) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Classroom not found',
      })
    }
    return cls
  }

  private async requireUnit(teacherId: string, unitId: string): Promise<SyllabusUnit> {
    const unit = await this.prisma.syllabusUnit.findUnique({
      where: { id: unitId },
      include: { classroom: { select: { teacherId: true, deletedAt: true } } },
    })
    if (!unit || unit.classroom.teacherId !== teacherId || unit.classroom.deletedAt) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Syllabus unit not found',
      })
    }
    return unit
  }

  private async requireTopic(teacherId: string, topicId: string): Promise<SyllabusTopic> {
    const topic = await this.prisma.syllabusTopic.findUnique({
      where: { id: topicId },
      include: { unit: { include: { classroom: { select: { teacherId: true, deletedAt: true } } } } },
    })
    if (
      !topic ||
      topic.unit.classroom.teacherId !== teacherId ||
      topic.unit.classroom.deletedAt
    ) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Syllabus topic not found',
      })
    }
    return topic
  }
}

function assertCompleteReorder(existing: string[], requested: string[]): void {
  const exSet = new Set(existing)
  const reqSet = new Set(requested)
  // Reject if any id in the request is unknown, or if any existing id is missing
  // from the request, or if the request contains duplicates.
  if (
    requested.length !== reqSet.size ||
    requested.length !== existing.length ||
    requested.some((id) => !exSet.has(id)) ||
    existing.some((id) => !reqSet.has(id))
  ) {
    throw new BusinessException({
      status: 400,
      code: ErrorCodes.VALIDATION_ERROR,
      message: 'Reorder payload must include every existing id exactly once',
    })
  }
}

function serializeUnit(u: SyllabusUnit): UnitResponse {
  return {
    id: u.id,
    classroomId: u.classroomId,
    title: u.title,
    description: u.description,
    order: u.order,
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
  }
}

function serializeTopic(t: SyllabusTopic): TopicResponse {
  return {
    id: t.id,
    unitId: t.unitId,
    title: t.title,
    description: t.description,
    order: t.order,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }
}
