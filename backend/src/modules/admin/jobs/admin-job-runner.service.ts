import { Injectable, Logger } from '@nestjs/common'
import { DSRKind, DSRStatus } from '@prisma/client'
import type { Job } from 'bullmq'
import { EnvService } from '../../../config/env.service.js'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { TenantContextService } from '../../../prisma/tenant-context.service.js'
import { RedisService } from '../../../redis/redis.service.js'
import { R2Client } from '../../files/r2.client.js'
import { EmailProducer } from '../../jobs/producers/email.producer.js'
import type { AdminExportJob, AdminGdprJob } from '../../jobs/queues.js'
import { ADMIN_ANOMALY_STREAM } from '../common/admin-events.js'
import { toCsv } from './csv.js'

const DAY_MS = 24 * 60 * 60 * 1000

/** Truncate a Date to a UTC midnight `Date`. */
const utcDay = (d: Date): Date => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))

/**
 * Executes every admin BullMQ job. `AdminQueueProcessor` dispatches `job.name`
 * here. Pure-DB jobs (metrics, expiry) are exact; export/GDPR jobs assemble
 * artifacts and upload them to R2 when configured.
 */
@Injectable()
export class AdminJobRunner {
  private readonly logger = new Logger(AdminJobRunner.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly env: EnvService,
    private readonly r2: R2Client,
    private readonly email: EmailProducer,
    private readonly tenant: TenantContextService,
  ) {}

  // ─── compute-daily-metrics (cron 30 0 * * *) ────────────────────────────────

  /** Roll the previous day into a single idempotent `DailyMetric` row. */
  /** Platform-wide rollup: explicit ministry scope, not an unscoped read. */
  async computeDailyMetrics(forDay?: Date): Promise<{ date: string }> {
    return this.tenant.runAsSystem('admin:daily-metrics', () =>
      this.computeDailyMetricsImpl(forDay),
    )
  }

  private async computeDailyMetricsImpl(forDay?: Date): Promise<{ date: string }> {
    const day = utcDay(forDay ?? new Date(Date.now() - DAY_MS))
    const dayEnd = new Date(day.getTime() + DAY_MS)
    const w7 = new Date(day.getTime() - 6 * DAY_MS)
    const w30 = new Date(day.getTime() - 29 * DAY_MS)

    const distinctActors = async (since: Date): Promise<number> => {
      const rows = await this.prisma.session.findMany({
        where: { createdAt: { gte: since, lt: dayEnd } },
        distinct: ['userId'],
        select: { userId: true },
      })
      return rows.length
    }

    const [dau, wau, mau, signups24h, signups7d, signups30d, activeClassrooms, ai, errors, p95] =
      await Promise.all([
        distinctActors(day),
        distinctActors(w7),
        distinctActors(w30),
        this.prisma.user.count({ where: { createdAt: { gte: day, lt: dayEnd } } }),
        this.prisma.user.count({ where: { createdAt: { gte: w7, lt: dayEnd } } }),
        this.prisma.user.count({ where: { createdAt: { gte: w30, lt: dayEnd } } }),
        this.prisma.classroom.count({ where: { deletedAt: null } }),
        this.prisma.aiUsageEvent.aggregate({
          where: { createdAt: { gte: day, lt: dayEnd } },
          _count: { _all: true },
          _sum: { estimatedCostUsd: true, inputTokens: true, outputTokens: true },
        }),
        this.prisma.aiUsageEvent.count({
          where: { createdAt: { gte: day, lt: dayEnd }, success: false },
        }),
        this.p95Latency(day, dayEnd),
      ])

    const data = {
      dau,
      wau,
      mau,
      signups: signups24h,
      signups7d,
      signups30d,
      activeClassrooms,
      aiCalls: ai._count._all,
      aiCostUsd: Number(ai._sum.estimatedCostUsd ?? 0),
      aiTokensIn: ai._sum.inputTokens ?? 0,
      aiTokensOut: ai._sum.outputTokens ?? 0,
      errors,
      p95Ms: p95,
    }

    await this.prisma.dailyMetric.upsert({
      where: { date: day },
      create: { date: day, data },
      update: { data, computedAt: new Date() },
    })
    return { date: day.toISOString().slice(0, 10) }
  }

  // ─── compute-ai-usage-daily (cron 15 0 * * *) ───────────────────────────────

  /** Roll `AiUsageEvent` into `AiUsageDaily` — delete-then-insert per day. */
  /** Platform-wide rollup: explicit ministry scope. */
  async computeAiUsageDaily(forDay?: Date): Promise<{ date: string; rows: number }> {
    return this.tenant.runAsSystem('admin:ai-usage-daily', () =>
      this.computeAiUsageDailyImpl(forDay),
    )
  }

  private async computeAiUsageDailyImpl(forDay?: Date): Promise<{ date: string; rows: number }> {
    const day = utcDay(forDay ?? new Date(Date.now() - DAY_MS))
    const dayEnd = new Date(day.getTime() + DAY_MS)

    const grouped = await this.prisma.aiUsageEvent.groupBy({
      by: ['feature', 'model', 'userId'],
      where: { createdAt: { gte: day, lt: dayEnd } },
      _sum: { inputTokens: true, outputTokens: true, estimatedCostUsd: true },
      _count: { _all: true },
    })

    await this.prisma.$transaction([
      this.prisma.aiUsageDaily.deleteMany({ where: { day } }),
      this.prisma.aiUsageDaily.createMany({
        data: grouped.map((g) => ({
          day,
          feature: g.feature,
          model: g.model,
          userId: g.userId,
          inputTokens: g._sum.inputTokens ?? 0,
          outputTokens: g._sum.outputTokens ?? 0,
          costUsd: g._sum.estimatedCostUsd ?? 0,
          callCount: g._count._all,
        })),
      }),
    ])
    return { date: day.toISOString().slice(0, 10), rows: grouped.length }
  }

  // ─── expire-impersonations (cron * * * * *) ─────────────────────────────────

  /** Defense in depth — the JWT strategy already rejects expired tokens. */
  async expireImpersonations(): Promise<{ ended: number }> {
    const result = await this.prisma.impersonationSession.updateMany({
      where: { endedAt: null, expiresAt: { lt: new Date() } },
      data: { endedAt: new Date() },
    })
    return { ended: result.count }
  }

  // ─── detect-anomalies (cron 0 * * * *) ──────────────────────────────────────

  /** Cheap hourly anomaly checks → `admin:anomalies` Redis stream (7d TTL). */
  /** Cross-school anomaly sweep: explicit ministry scope. */
  async detectAnomalies(): Promise<{ found: number }> {
    return this.tenant.runAsSystem('admin:detect-anomalies', () => this.detectAnomaliesImpl())
  }

  private async detectAnomaliesImpl(): Promise<{ found: number }> {
    const since = new Date(Date.now() - 60 * 60 * 1000)
    let found = 0

    const bigSpenders = await this.prisma.aiUsageEvent.groupBy({
      by: ['userId'],
      where: { createdAt: { gte: since }, userId: { not: null } },
      _sum: { estimatedCostUsd: true },
      having: { estimatedCostUsd: { _sum: { gt: 10 } } },
    })
    for (const row of bigSpenders) {
      await this.pushAnomaly({
        kind: 'ai_cost_spike',
        severity: 'warning',
        detail: `User ${row.userId} spent $${Number(row._sum.estimatedCostUsd ?? 0).toFixed(2)} on AI in the last hour`,
      })
      found++
    }
    return { found }
  }

  // ─── archive-audit-monthly (cron 0 4 1 * *) ─────────────────────────────────

  /**
   * Delete `AdminAuditLog` rows older than 2 years. The append-only triggers
   * are dropped and recreated inside the same transaction — the one sanctioned
   * exception to the table's immutability (see prisma/README.md).
   * TODO(phase-20): export the deleted rows to R2 as Parquet before deletion.
   */
  async archiveAuditMonthly(): Promise<{ deleted: number }> {
    const cutoff = new Date(Date.now() - 2 * 365 * DAY_MS)
    const deleted = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('DROP TRIGGER IF EXISTS admin_audit_log_no_update ON "AdminAuditLog"')
      await tx.$executeRawUnsafe('DROP TRIGGER IF EXISTS admin_audit_log_no_delete ON "AdminAuditLog"')
      const result = await tx.adminAuditLog.deleteMany({ where: { createdAt: { lt: cutoff } } })
      await tx.$executeRawUnsafe(
        'CREATE TRIGGER admin_audit_log_no_update BEFORE UPDATE ON "AdminAuditLog" ' +
          'FOR EACH ROW EXECUTE FUNCTION admin_audit_log_immutable()',
      )
      await tx.$executeRawUnsafe(
        'CREATE TRIGGER admin_audit_log_no_delete BEFORE DELETE ON "AdminAuditLog" ' +
          'FOR EACH ROW EXECUTE FUNCTION admin_audit_log_immutable()',
      )
      return result.count
    })
    return { deleted }
  }

  // ─── gdpr-export ────────────────────────────────────────────────────────────

  /**
   * Exports one subject's data, so it runs in that subject's own scope
   * rather than ministry-wide — the export must not be able to reach beyond
   * the school the subject belongs to.
   */
  async runGdprExport(job: Job<AdminGdprJob>): Promise<{ dsrId: string; fileKey: string | null }> {
    // Scope to the *data subject*, not the admin who queued the job:
    // job.data.userId is the requester. DataSubjectRequest is a global table,
    // so this lookup needs no scope of its own.
    const dsr = await this.prisma.dataSubjectRequest.findUnique({
      where: { id: job.data.dsrId },
      select: { userId: true },
    })
    if (!dsr) return { dsrId: job.data.dsrId, fileKey: null }
    return this.tenant.runForUserId(dsr.userId, 'admin:gdpr-export', () =>
      this.runGdprExportImpl(job),
    )
  }

  private async runGdprExportImpl(job: Job<AdminGdprJob>): Promise<{ dsrId: string; fileKey: string | null }> {
    const dsr = await this.prisma.dataSubjectRequest.findUnique({ where: { id: job.data.dsrId } })
    if (!dsr || dsr.status === DSRStatus.CANCELLED) return { dsrId: job.data.dsrId, fileKey: null }
    await this.prisma.dataSubjectRequest.update({
      where: { id: dsr.id },
      data: { status: DSRStatus.IN_PROGRESS },
    })

    try {
      const userId = dsr.userId
      const [user, classrooms, students, lessonPlans, aiUsage, calendarEvents, posts] =
        await Promise.all([
          this.prisma.user.findUnique({ where: { id: userId }, include: { profile: true } }),
          this.prisma.classroom.findMany({ where: { teacherId: userId } }),
          this.prisma.student.findMany({ where: { createdById: userId } }),
          this.prisma.lessonPlan.findMany({ where: { ownerId: userId } }),
          this.prisma.aiUsageEvent.findMany({ where: { userId }, take: 5000 }),
          this.prisma.calendarEvent.findMany({ where: { ownerId: userId } }),
          this.prisma.communityPost.findMany({ where: { authorId: userId } }),
        ])

      const bundle = {
        exportedAt: new Date().toISOString(),
        user,
        classrooms,
        students,
        lessonPlans,
        aiUsage,
        calendarEvents,
        communityPosts: posts,
      }
      // NOTE: the architecture calls for a multi-file ZIP; v1 ships a single
      // JSON document. The ZIP packaging is a follow-up.
      const fileKey = `private/gdpr-exports/${dsr.id}.json`
      let signedUrl: string | null = null
      if (this.r2.configured) {
        await this.r2.putObject(fileKey, Buffer.from(JSON.stringify(bundle, null, 2)), 'application/json')
        signedUrl = (
          await this.r2.getSignedDownloadUrl({ key: fileKey, expiresIn: 7 * 24 * 60 * 60 })
        ).url
      }

      await this.prisma.dataSubjectRequest.update({
        where: { id: dsr.id },
        data: { status: DSRStatus.COMPLETED, completedAt: new Date(), resultFileKey: fileKey },
      })
      if (user && signedUrl) {
        await this.email.enqueue({
          userId,
          to: user.email,
          template: 'gdpr-export-ready',
          topic: 'security',
          props: { downloadUrl: signedUrl },
        })
      }
      return { dsrId: dsr.id, fileKey }
    } catch (err) {
      await this.prisma.dataSubjectRequest.update({
        where: { id: dsr.id },
        data: { status: DSRStatus.FAILED },
      })
      throw err
    }
  }

  // ─── gdpr-delete (cron 0 3 * * *) ───────────────────────────────────────────

  /**
   * Hard-delete users whose scheduled deletion is due. Audit rows are kept —
   * `AuditService` already redacts PII at write time, so no row mutation is
   * needed to satisfy "remove PII, keep the row".
   */
  async runGdprDeletes(): Promise<{ processed: number }> {
    const due = await this.prisma.dataSubjectRequest.findMany({
      where: {
        kind: DSRKind.DELETE,
        status: DSRStatus.PENDING,
        scheduledFor: { lte: new Date() },
      },
      take: 100,
    })
    let processed = 0
    for (const dsr of due) {
      try {
        await this.prisma.user.delete({ where: { id: dsr.userId } })
        await this.prisma.dataSubjectRequest.update({
          where: { id: dsr.id },
          data: { status: DSRStatus.COMPLETED, completedAt: new Date() },
        })
        processed++
      } catch (err) {
        this.logger.error(
          { err: err instanceof Error ? err.message : String(err), dsrId: dsr.id },
          'gdpr hard-delete failed',
        )
        await this.prisma.dataSubjectRequest.update({
          where: { id: dsr.id },
          data: { status: DSRStatus.FAILED },
        })
      }
    }
    return { processed }
  }

  // ─── export-users / export-ai-usage / export-audit ──────────────────────────

  /**
   * Stream a filtered result set to a CSV in R2 and return a 24h signed URL.
   * NOTE: v1 assembles the CSV in memory then uploads it; for the current data
   * volumes this stays well under the 100MB budget. True Postgres-cursor →
   * multipart streaming is the documented follow-up.
   */
  async runExport(job: Job<AdminExportJob>): Promise<{ signedUrl: string | null; rows: number }> {
    const { exportKind } = job.data
    const built = await this.buildExportCsv(exportKind)
    await job.updateProgress(80)

    const fileKey = `private/admin-exports/${exportKind}-${job.id ?? Date.now()}.csv`
    let signedUrl: string | null = null
    if (this.r2.configured) {
      await this.r2.putObject(fileKey, Buffer.from(built.csv, 'utf8'), 'text/csv')
      signedUrl = (
        await this.r2.getSignedDownloadUrl({
          key: fileKey,
          expiresIn: 24 * 60 * 60,
          asAttachment: true,
          filename: `${exportKind}-export.csv`,
        })
      ).url
    }
    await job.updateProgress(100)
    return { signedUrl, rows: built.rows }
  }

  // ─── helpers ────────────────────────────────────────────────────────────────

  private async buildExportCsv(
    kind: AdminExportJob['exportKind'],
  ): Promise<{ csv: string; rows: number }> {
    if (kind === 'users') {
      const users = await this.prisma.user.findMany({
        include: { profile: true },
        take: 200_000,
      })
      const csv = toCsv(
        ['id', 'email', 'fullName', 'role', 'status', 'createdAt'],
        users.map((u) => [
          u.id,
          u.email,
          u.profile?.fullName ?? '',
          u.role,
          u.status,
          u.createdAt.toISOString(),
        ]),
      )
      return { csv, rows: users.length }
    }
    if (kind === 'ai-usage') {
      const rows = await this.prisma.aiUsageDaily.findMany({ take: 200_000 })
      const csv = toCsv(
        ['day', 'feature', 'model', 'userId', 'inputTokens', 'outputTokens', 'costUsd', 'callCount'],
        rows.map((r) => [
          r.day.toISOString().slice(0, 10),
          r.feature,
          r.model,
          r.userId ?? '',
          r.inputTokens,
          r.outputTokens,
          r.costUsd.toString(),
          r.callCount,
        ]),
      )
      return { csv, rows: rows.length }
    }
    // audit
    const rows = await this.prisma.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200_000,
    })
    const csv = toCsv(
      ['id', 'adminId', 'action', 'targetType', 'targetId', 'reason', 'impersonating', 'createdAt'],
      rows.map((r) => [
        r.id,
        r.adminId,
        r.action,
        r.targetType ?? '',
        r.targetId ?? '',
        r.reason ?? '',
        r.impersonating ?? '',
        r.createdAt.toISOString(),
      ]),
    )
    return { csv, rows: rows.length }
  }

  private async p95Latency(start: Date, end: Date): Promise<number> {
    try {
      const rows = await this.prisma.$queryRaw<Array<{ p95: number | null }>>`
        SELECT percentile_cont(0.95) WITHIN GROUP (ORDER BY "durationMs") AS p95
        FROM "AiUsageEvent"
        WHERE "createdAt" >= ${start} AND "createdAt" < ${end}
      `
      return Math.round(Number(rows[0]?.p95 ?? 0))
    } catch {
      return 0
    }
  }

  private async pushAnomaly(a: { kind: string; severity: string; detail: string }): Promise<void> {
    try {
      await this.redis.client.xadd(
        ADMIN_ANOMALY_STREAM,
        'MAXLEN',
        '~',
        '1000',
        '*',
        'kind',
        a.kind,
        'severity',
        a.severity,
        'detail',
        a.detail,
        'at',
        new Date().toISOString(),
      )
      await this.redis.client.expire(ADMIN_ANOMALY_STREAM, 7 * 24 * 60 * 60)
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'failed to push anomaly',
      )
    }
  }
}
