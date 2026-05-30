import { Injectable } from '@nestjs/common'
import { Locale, Prisma, type Presentation } from '@prisma/client'
import type {
  CreatePresentationManualInput,
  UpdatePresentationInput,
} from '@app/zod-schemas/library'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { AI_TO_LOCALE } from '../lessons/lessons.service.js'
import { PresentationsRepository, type ListPresentationsArgs } from './presentations.repository.js'

export interface PresentationItem {
  id: string
  ownerId: string
  title: string
  subject: string
  gradeLevel: string | null
  language: Locale
  slides: unknown
  thumbnailUrl: string | null
  tags: string[]
  promptVersion: string
  modelUsed: string
  createdAt: string
  updatedAt: string
}

@Injectable()
export class PresentationsService {
  constructor(private readonly repo: PresentationsRepository) {}

  async list(args: ListPresentationsArgs): Promise<{ items: PresentationItem[]; nextCursor: string | null }> {
    const rows = await this.repo.list(args)
    const hasMore = rows.length > args.limit
    const items = (hasMore ? rows.slice(0, args.limit) : rows).map(serialize)
    return { items, nextCursor: hasMore ? items[items.length - 1]!.id : null }
  }

  async getOne(ownerId: string, id: string): Promise<PresentationItem> {
    const row = await this.repo.findById(ownerId, id)
    if (!row) throw notFound()
    return serialize(row)
  }

  async createManual(ownerId: string, input: CreatePresentationManualInput): Promise<PresentationItem> {
    const row = await this.repo.create({
      ownerId,
      title: input.title,
      subject: input.subject,
      gradeLevel: input.gradeLevel ?? null,
      language: AI_TO_LOCALE[input.language] ?? Locale.EN,
      slides: input.slides as Prisma.InputJsonValue,
      thumbnailUrl: input.thumbnailUrl ?? null,
      tags: input.tags,
      promptVersion: 'manual',
      modelUsed: 'manual',
    })
    return serialize(row)
  }

  async update(ownerId: string, id: string, patch: UpdatePresentationInput): Promise<PresentationItem> {
    await this.requireOwned(ownerId, id)
    const data: Prisma.PresentationUpdateInput = {}
    if (patch.title !== undefined) data.title = patch.title
    if (patch.subject !== undefined) data.subject = patch.subject
    if (patch.gradeLevel !== undefined) data.gradeLevel = patch.gradeLevel
    if (patch.slides !== undefined) data.slides = patch.slides as Prisma.InputJsonValue
    if (patch.thumbnailUrl !== undefined) data.thumbnailUrl = patch.thumbnailUrl
    if (patch.tags !== undefined) data.tags = patch.tags
    return serialize(await this.repo.update(id, data))
  }

  async softDelete(ownerId: string, id: string): Promise<void> {
    await this.requireOwned(ownerId, id)
    await this.repo.softDelete(id)
  }

  private async requireOwned(ownerId: string, id: string): Promise<Presentation> {
    const row = await this.repo.findById(ownerId, id)
    if (!row) throw notFound()
    return row
  }
}

function notFound(): BusinessException {
  return new BusinessException({ status: 404, code: ErrorCodes.NOT_FOUND, message: 'Presentation not found' })
}

export function serialize(row: Presentation): PresentationItem {
  return {
    id: row.id,
    ownerId: row.ownerId,
    title: row.title,
    subject: row.subject,
    gradeLevel: row.gradeLevel,
    language: row.language,
    slides: row.slides,
    thumbnailUrl: row.thumbnailUrl,
    tags: row.tags,
    promptVersion: row.promptVersion,
    modelUsed: row.modelUsed,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}
