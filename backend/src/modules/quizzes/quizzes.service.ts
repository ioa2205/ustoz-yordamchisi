import { Injectable } from '@nestjs/common'
import { Locale, Prisma, type Quiz } from '@prisma/client'
import type {
  CreateQuizManualInput,
  UpdateQuizInput,
} from '@app/zod-schemas/library'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { AI_TO_LOCALE } from '../lessons/lessons.service.js'
import { QuizzesRepository, type ListQuizzesArgs } from './quizzes.repository.js'

export interface QuizItem {
  id: string
  ownerId: string
  title: string
  subject: string
  gradeLevel: string | null
  language: Locale
  questions: unknown
  tags: string[]
  promptVersion: string
  modelUsed: string
  createdAt: string
  updatedAt: string
}

@Injectable()
export class QuizzesService {
  constructor(private readonly repo: QuizzesRepository) {}

  async list(args: ListQuizzesArgs): Promise<{ items: QuizItem[]; nextCursor: string | null }> {
    const rows = await this.repo.list(args)
    const hasMore = rows.length > args.limit
    const items = (hasMore ? rows.slice(0, args.limit) : rows).map(serialize)
    return { items, nextCursor: hasMore ? items[items.length - 1]!.id : null }
  }

  async getOne(ownerId: string, id: string): Promise<QuizItem> {
    const row = await this.repo.findById(ownerId, id)
    if (!row) throw notFound()
    return serialize(row)
  }

  async createManual(ownerId: string, input: CreateQuizManualInput): Promise<QuizItem> {
    const row = await this.repo.create({
      ownerId,
      title: input.title,
      subject: input.subject,
      gradeLevel: input.gradeLevel ?? null,
      language: AI_TO_LOCALE[input.language] ?? Locale.EN,
      questions: input.questions as Prisma.InputJsonValue,
      tags: input.tags,
      promptVersion: 'manual',
      modelUsed: 'manual',
    })
    return serialize(row)
  }

  async update(ownerId: string, id: string, patch: UpdateQuizInput): Promise<QuizItem> {
    await this.requireOwned(ownerId, id)
    const data: Prisma.QuizUpdateInput = {}
    if (patch.title !== undefined) data.title = patch.title
    if (patch.subject !== undefined) data.subject = patch.subject
    if (patch.gradeLevel !== undefined) data.gradeLevel = patch.gradeLevel
    if (patch.questions !== undefined) data.questions = patch.questions as Prisma.InputJsonValue
    if (patch.tags !== undefined) data.tags = patch.tags
    return serialize(await this.repo.update(id, data))
  }

  async softDelete(ownerId: string, id: string): Promise<void> {
    await this.requireOwned(ownerId, id)
    await this.repo.softDelete(id)
  }

  private async requireOwned(ownerId: string, id: string): Promise<Quiz> {
    const row = await this.repo.findById(ownerId, id)
    if (!row) throw notFound()
    return row
  }
}

function notFound(): BusinessException {
  return new BusinessException({ status: 404, code: ErrorCodes.NOT_FOUND, message: 'Quiz not found' })
}

export function serialize(row: Quiz): QuizItem {
  return {
    id: row.id,
    ownerId: row.ownerId,
    title: row.title,
    subject: row.subject,
    gradeLevel: row.gradeLevel,
    language: row.language,
    questions: row.questions,
    tags: row.tags,
    promptVersion: row.promptVersion,
    modelUsed: row.modelUsed,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}
