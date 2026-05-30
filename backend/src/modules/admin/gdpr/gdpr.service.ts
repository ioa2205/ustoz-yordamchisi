import { Injectable } from '@nestjs/common'
import { DSRKind, DSRStatus, type DataSubjectRequest, UserStatus } from '@prisma/client'
import { BusinessException } from '../../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../../common/errors/error-codes.js'
import { EnvService } from '../../../config/env.service.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { AuthService } from '../../auth/auth.service.js'
import { AdminJobsProducer } from '../../jobs/producers/admin-jobs.producer.js'
import type { DsrInfo } from './gdpr.types.js'

/**
 * GDPR data-subject-request orchestration. Export and delete both run as BullMQ
 * jobs (`gdpr-export` / `gdpr-delete`); this service only records the request
 * and enqueues / schedules it.
 */
@Injectable()
export class GdprService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly adminJobs: AdminJobsProducer,
    private readonly env: EnvService,
  ) {}

  /** Create an EXPORT request and enqueue the assembly job. */
  async startExport(userId: string, adminId: string): Promise<{ dsrId: string; jobId: string }> {
    await this.requireUser(userId)
    const dsr = await this.prisma.dataSubjectRequest.create({
      data: {
        userId,
        kind: DSRKind.EXPORT,
        status: DSRStatus.PENDING,
        handledById: adminId,
      },
    })
    const jobId = await this.adminJobs.enqueueGdpr({
      userId,
      dsrId: dsr.id,
      kind: 'export',
    })
    return { dsrId: dsr.id, jobId }
  }

  /** Create a DELETE request, scheduled after the grace window; suspend now. */
  async scheduleDelete(
    userId: string,
    adminId: string,
  ): Promise<{ dsrId: string; scheduledFor: string }> {
    await this.requireUser(userId)
    const existing = await this.prisma.dataSubjectRequest.findFirst({
      where: { userId, kind: DSRKind.DELETE, status: DSRStatus.PENDING },
    })
    if (existing) {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.CONFLICT,
        message: 'A deletion is already scheduled for this user',
      })
    }
    const scheduledFor = new Date(
      Date.now() + this.env.get('GDPR_DELETE_GRACE_DAYS') * 24 * 60 * 60 * 1000,
    )
    const dsr = await this.prisma.dataSubjectRequest.create({
      data: {
        userId,
        kind: DSRKind.DELETE,
        status: DSRStatus.PENDING,
        scheduledFor,
        handledById: adminId,
      },
    })
    // Suspend immediately so the account is inert during the grace window.
    await this.auth.adminUpdateAccount(userId, { status: UserStatus.SUSPENDED })
    await this.auth.logoutAll(userId)
    return { dsrId: dsr.id, scheduledFor: scheduledFor.toISOString() }
  }

  /** Cancel a pending request (export or delete). */
  async cancel(requestId: string): Promise<DsrInfo> {
    const dsr = await this.prisma.dataSubjectRequest.findUnique({ where: { id: requestId } })
    if (!dsr) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Data-subject request not found',
      })
    }
    if (dsr.status !== DSRStatus.PENDING) {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.CONFLICT,
        message: `Cannot cancel a request in status ${dsr.status}`,
      })
    }
    const updated = await this.prisma.dataSubjectRequest.update({
      where: { id: requestId },
      data: { status: DSRStatus.CANCELLED },
    })
    return this.serialize(updated)
  }

  async listRequests(status?: DSRStatus): Promise<DsrInfo[]> {
    const rows = await this.prisma.dataSubjectRequest.findMany({
      where: status ? { status } : {},
      orderBy: { requestedAt: 'desc' },
      take: 200,
    })
    return rows.map((r) => this.serialize(r))
  }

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

  private serialize(d: DataSubjectRequest): DsrInfo {
    return {
      id: d.id,
      userId: d.userId,
      kind: d.kind,
      status: d.status,
      requestedAt: d.requestedAt.toISOString(),
      scheduledFor: d.scheduledFor?.toISOString() ?? null,
      completedAt: d.completedAt?.toISOString() ?? null,
      resultFileKey: d.resultFileKey,
      handledById: d.handledById,
    }
  }
}
