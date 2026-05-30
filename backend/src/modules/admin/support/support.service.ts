import { Injectable } from '@nestjs/common'
import type { AdminSavedView, Prisma, UserNote } from '@prisma/client'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import type { AuthUser } from '../../../common/types/auth.types.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import type {
  CreateNoteInput,
  CreateSavedViewInput,
  UpdateNoteInput,
  UpdateSavedViewInput,
} from './support.schemas.js'
import type { AdminSavedViewInfo, AdminUserNote } from './support.types.js'

/** Internal user notes + admin saved segment views. */
@Injectable()
export class AdminSupportService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Notes ────────────────────────────────────────────────────────────────

  async listNotes(userId: string): Promise<AdminUserNote[]> {
    const rows = await this.prisma.userNote.findMany({
      where: { userId },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    })
    return rows.map((r) => this.serializeNote(r))
  }

  async createNote(
    userId: string,
    authorId: string,
    input: CreateNoteInput,
  ): Promise<AdminUserNote> {
    await this.requireUser(userId)
    const note = await this.prisma.userNote.create({
      data: { userId, authorId, body: input.body, isPinned: input.isPinned },
    })
    return this.serializeNote(note)
  }

  async updateNote(
    userId: string,
    noteId: string,
    input: UpdateNoteInput,
  ): Promise<{ before: AdminUserNote; after: AdminUserNote }> {
    const before = await this.requireNote(userId, noteId)
    const data: Prisma.UserNoteUpdateInput = {}
    if (input.body !== undefined) data.body = input.body
    if (input.isPinned !== undefined) data.isPinned = input.isPinned
    const after = await this.prisma.userNote.update({ where: { id: noteId }, data })
    return { before: this.serializeNote(before), after: this.serializeNote(after) }
  }

  async deleteNote(userId: string, noteId: string): Promise<AdminUserNote> {
    const note = await this.requireNote(userId, noteId)
    await this.prisma.userNote.delete({ where: { id: noteId } })
    return this.serializeNote(note)
  }

  // ─── Saved views ──────────────────────────────────────────────────────────

  async listSavedViews(admin: AuthUser, kind?: string): Promise<AdminSavedViewInfo[]> {
    const rows = await this.prisma.adminSavedView.findMany({
      where: {
        OR: [{ ownerId: admin.userId }, { isShared: true }],
        ...(kind ? { kind } : {}),
      },
      orderBy: { updatedAt: 'desc' },
    })
    return rows.map((r) => this.serializeView(r))
  }

  async createSavedView(
    ownerId: string,
    input: CreateSavedViewInput,
  ): Promise<AdminSavedViewInfo> {
    const view = await this.prisma.adminSavedView.create({
      data: {
        ownerId,
        kind: input.kind,
        name: input.name,
        filterJson: input.filterJson as Prisma.InputJsonValue,
        isShared: input.isShared,
      },
    })
    return this.serializeView(view)
  }

  async updateSavedView(
    id: string,
    admin: AuthUser,
    input: UpdateSavedViewInput,
  ): Promise<AdminSavedViewInfo> {
    await this.requireOwnedView(id, admin)
    const data: Prisma.AdminSavedViewUpdateInput = {}
    if (input.name !== undefined) data.name = input.name
    if (input.isShared !== undefined) data.isShared = input.isShared
    if (input.filterJson !== undefined) data.filterJson = input.filterJson as Prisma.InputJsonValue
    const view = await this.prisma.adminSavedView.update({ where: { id }, data })
    return this.serializeView(view)
  }

  async deleteSavedView(id: string, admin: AuthUser): Promise<void> {
    await this.requireOwnedView(id, admin)
    await this.prisma.adminSavedView.delete({ where: { id } })
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private async requireUser(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } })
    if (!user) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'User not found',
      })
    }
  }

  private async requireNote(userId: string, noteId: string): Promise<UserNote> {
    const note = await this.prisma.userNote.findUnique({ where: { id: noteId } })
    if (!note || note.userId !== userId) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Note not found',
      })
    }
    return note
  }

  /** Editing/deleting a view is owner-or-SUPERADMIN. */
  private async requireOwnedView(id: string, admin: AuthUser): Promise<AdminSavedView> {
    const view = await this.prisma.adminSavedView.findUnique({ where: { id } })
    if (!view) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Saved view not found',
      })
    }
    if (view.ownerId !== admin.userId && admin.role !== 'SUPERADMIN') {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.FORBIDDEN,
        message: 'Only the owner or a SUPERADMIN can modify this view',
      })
    }
    return view
  }

  private serializeNote(n: UserNote): AdminUserNote {
    return {
      id: n.id,
      userId: n.userId,
      authorId: n.authorId,
      body: n.body,
      isPinned: n.isPinned,
      createdAt: n.createdAt.toISOString(),
      updatedAt: n.updatedAt.toISOString(),
    }
  }

  private serializeView(v: AdminSavedView): AdminSavedViewInfo {
    return {
      id: v.id,
      ownerId: v.ownerId,
      kind: v.kind,
      name: v.name,
      filterJson: v.filterJson ?? null,
      isShared: v.isShared,
      createdAt: v.createdAt.toISOString(),
      updatedAt: v.updatedAt.toISOString(),
    }
  }
}
