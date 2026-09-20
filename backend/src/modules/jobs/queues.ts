import type { JobsOptions } from 'bullmq'
import type { CreateLessonPlanRequest } from '@app/zod-schemas/ai'

export enum QueueName {
  AiGeneration = 'ai-generation',
  Cleanup = 'cleanup',
  Email = 'email',
  Export = 'export',
  RecomputeRisk = 'recompute-risk',
  Sms = 'sms',
  SyncEmaktab = 'sync-emaktab',
  SyncGoogleCalendar = 'sync-google-calendar',
  VirusScan = 'virus-scan',
  /** Phase 11b — admin async work + scheduled roll-ups (dispatched by job name). */
  Admin = 'admin',
}

export const ALL_QUEUE_NAMES = Object.values(QueueName) as QueueName[]

/**
 * `userId` carried by jobs the platform schedules for itself (cron roll-ups,
 * cleanup sweeps). It is a sentinel, not a `User.id` — consumers that write
 * user-scoped rows (notifications, audit) must skip it.
 */
export const SYSTEM_JOB_OWNER = 'system'

interface JobBase {
  requestId: string
  userId: string
}

export interface AiGenerationJob extends JobBase {
  feature:
    | 'lesson-plan'
    | 'lesson-refine'
    | 'resource-generate'
    | 'presentation-generate'
    | 'quiz-generate'
    | 'quiz-scan'
    | 'assignment-suggestion'
    | 'intervention-suggestions'
    | 'learning-goal-suggestion'
    | 'student-import'
    | 'summary:teacher'
    | 'summary:student'
  payload: CreateLessonPlanRequest | Record<string, unknown>
}

export interface RecomputeRiskJob extends JobBase {
  classroomId: string
  studentId?: string
}

export interface EmailJob extends JobBase {
  to: string
  subject?: string
  template: string
  props?: Record<string, unknown>
  data?: Record<string, unknown>
  locale?: string | undefined
  topic?: string | undefined
}

export interface SmsJob extends JobBase {
  to: string
  template: string
  props?: Record<string, unknown>
  locale?: string | undefined
  topic?: string | undefined
}

export interface ExportJob extends JobBase {
  resourceType: string
  resourceId: string
  format: 'pdf' | 'docx' | 'csv'
}

export interface SyncEmaktabJob extends JobBase {
  classId: string
}

export interface SyncGoogleCalendarJob extends JobBase {
  calendarId: string
}

export interface VirusScanJob extends JobBase {
  key: string
  sha256?: string
}

export interface CleanupJob {
  requestId: string
  userId: string
  task: 'r2-trash-audit'
}

// ─── Admin (Phase 11b) ──────────────────────────────────────────────────────
// The `admin` queue carries several job kinds, discriminated by BullMQ job
// name. `AdminQueueProcessor` dispatches on the name.

/** Audit attribution captured at enqueue time (the HTTP request is long gone). */
export interface AdminJobActor {
  adminId: string
  impersonating?: string | undefined
  ipAddress: string
  userAgent: string
  requestId: string
}

/** Job name `bulk-user-action` — bulk suspend / unsuspend / force-logout. */
export interface AdminBulkUserActionJob extends JobBase {
  action: 'suspend' | 'unsuspend' | 'force_logout'
  targetIds: string[]
  reason: string
  actor: AdminJobActor
}

/** Job name `audit-export` / `export-users` / `export-ai-usage` — streamed CSV. */
export interface AdminExportJob extends JobBase {
  exportKind: 'audit' | 'users' | 'ai-usage'
  filter: Record<string, unknown>
  actor: AdminJobActor
}

/** Job name `gdpr-export` / `gdpr-delete` — data-subject request processing. */
export interface AdminGdprJob extends JobBase {
  dsrId: string
  kind: 'export' | 'delete'
}

/** Scheduled (cron) jobs carry no caller payload; `userId` is the `system` actor. */
export interface AdminScheduledJob extends JobBase {
  scheduled: true
}

export type AdminJob =
  | AdminBulkUserActionJob
  | AdminExportJob
  | AdminGdprJob
  | AdminScheduledJob

export type JobDataByQueue = {
  [QueueName.AiGeneration]: AiGenerationJob
  [QueueName.Cleanup]: CleanupJob
  [QueueName.Email]: EmailJob
  [QueueName.Export]: ExportJob
  [QueueName.RecomputeRisk]: RecomputeRiskJob
  [QueueName.Sms]: SmsJob
  [QueueName.SyncEmaktab]: SyncEmaktabJob
  [QueueName.SyncGoogleCalendar]: SyncGoogleCalendarJob
  [QueueName.VirusScan]: VirusScanJob
  [QueueName.Admin]: AdminJob
}

/**
 * Per-queue retry / concurrency policy. The processor reads `concurrency`,
 * the producer reads `jobOptions` (attempts, backoff, timeout, retention).
 */
export interface QueuePolicy {
  concurrency: number
  jobOptions: JobsOptions
}

const COMMON_RETENTION: Pick<JobsOptions, 'removeOnComplete' | 'removeOnFail'> = {
  // Keep completed jobs for 24 h (status lookups + audit), fails for 30 days
  // (dead-letter inspection).
  removeOnComplete: { age: 24 * 60 * 60, count: 5_000 },
  removeOnFail: { age: 30 * 24 * 60 * 60 },
}

export const QUEUE_POLICIES: Record<QueueName, QueuePolicy> = {
  [QueueName.AiGeneration]: {
    concurrency: 4,
    jobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 1_000 },
      // 120 s job timeout — BullMQ surfaces this as a stalled-then-failed job.
      // Backoff sequence: 1s/4s/16s/64s/256s.
      ...COMMON_RETENTION,
    },
  },
  [QueueName.Email]: {
    concurrency: 5,
    jobOptions: {
      attempts: 5,
      backoff: { type: 'fixed', delay: 30_000 },
      ...COMMON_RETENTION,
    },
  },
  [QueueName.Sms]: {
    concurrency: 5,
    jobOptions: {
      attempts: 5,
      backoff: { type: 'fixed', delay: 30_000 },
      ...COMMON_RETENTION,
    },
  },
  [QueueName.VirusScan]: {
    concurrency: 2,
    jobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 10_000 },
      ...COMMON_RETENTION,
    },
  },
  [QueueName.Cleanup]: {
    concurrency: 1,
    jobOptions: {
      attempts: 2,
      backoff: { type: 'fixed', delay: 60_000 },
      ...COMMON_RETENTION,
    },
  },
  [QueueName.Export]: {
    concurrency: 1,
    jobOptions: {
      attempts: 2,
      backoff: { type: 'exponential', delay: 5_000 },
      ...COMMON_RETENTION,
    },
  },
  [QueueName.RecomputeRisk]: {
    concurrency: 4,
    jobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2_000 },
      ...COMMON_RETENTION,
    },
  },
  [QueueName.SyncEmaktab]: {
    concurrency: 2,
    jobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 60_000 },
      ...COMMON_RETENTION,
    },
  },
  [QueueName.SyncGoogleCalendar]: {
    concurrency: 2,
    jobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 60_000 },
      ...COMMON_RETENTION,
    },
  },
  [QueueName.Admin]: {
    concurrency: 2,
    jobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5_000 },
      ...COMMON_RETENTION,
    },
  },
}

export const jobOptionsWithOwner = (
  options: JobsOptions,
  userId: string,
): JobsOptions & { metadata: { userId: string } } => ({
  ...options,
  metadata: { userId },
})

export const AI_GENERATION_JOB_TIMEOUT_MS = 120_000
