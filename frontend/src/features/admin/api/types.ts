/**
 * Hand-authored TypeScript mirror of the backend admin DTOs
 * (`backend/src/modules/admin/**`). The OpenAPI codegen pipeline
 * (`pnpm codegen:api`) only emits a `/admin/users` placeholder today because
 * regenerating requires booting NestJS with a live DB/Redis; until that runs in
 * CI, these types are the single source of truth for the admin client.
 *
 * Keep field names/optionality in lockstep with the backend response shapes.
 * When codegen catches up, swap `@/features/admin/api/client` over to the
 * generated `paths` and delete this file.
 */
import type { CursorPage } from '@app/types'

// ---------------------------------------------------------------------------
// Enums (backend/prisma/schema.prisma)
// ---------------------------------------------------------------------------

export type Role =
  | 'TEACHER'
  | 'STUDENT'
  | 'SUPPORT'
  | 'OPS'
  | 'PRODUCT_VIEWER'
  | 'SECURITY'
  | 'ADMIN'
  | 'SUPERADMIN'

/** Roles that may enter the admin panel at all (middleware + shell gate). */
export const ADMIN_ROLES: readonly Role[] = [
  'SUPPORT',
  'OPS',
  'PRODUCT_VIEWER',
  'SECURITY',
  'ADMIN',
  'SUPERADMIN',
] as const

export function isAdminRole(role: string | undefined | null): role is Role {
  return !!role && (ADMIN_ROLES as readonly string[]).includes(role)
}

export type UserStatus =
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'PENDING_VERIFICATION'
  | 'DEACTIVATED'

export type IntegrationProvider = 'GOOGLE_CALENDAR' | 'EMAKTAB' | 'GOOGLE_DRIVE'

// ---------------------------------------------------------------------------
// Permission catalogue (backend/prisma/seed.ts)
// ---------------------------------------------------------------------------

export const PERMISSION_KEYS = [
  'users:read',
  'users:suspend',
  'users:role_change',
  'users:delete',
  'users:impersonate',
  'users:force_logout',
  'users:reset_password',
  'users:export_data',
  'ai:view_costs',
  'ai:retry_jobs',
  'ai:override_budget',
  'settings:read',
  'settings:write',
  'flags:read',
  'flags:write',
  'flags:killswitch',
  'audit:read',
  'audit:export',
  'content:moderate',
  'ops:queue_admin',
  'ops:cache_admin',
  'ops:db_inspect',
  'gdpr:export',
  'gdpr:delete',
  'support:notes_write',
  'grants:create',
] as const

export type PermissionKey = (typeof PERMISSION_KEYS)[number]

// ---------------------------------------------------------------------------
// whoami
// ---------------------------------------------------------------------------

export interface AdminWhoami {
  userId: string
  role: Role
  permissions: string[]
  impersonating: {
    targetUserId: string
    impersonationSessionId: string | null
  } | null
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export interface UserListQuery {
  q?: string
  role?: Role
  status?: UserStatus
  signupAfter?: string
  signupBefore?: string
  lastActiveAfter?: string
  lastActiveBefore?: string
  hasIntegration?: IntegrationProvider
  cursor?: string
  limit?: number
}

export interface AdminUserListItem {
  id: string
  email: string
  fullName: string
  role: Role
  status: UserStatus
  createdAt: string
  lastLoginAt: string | null
  deletedAt: string | null
}

export type AdminUserListResult = CursorPage<AdminUserListItem>

export interface AdminSessionInfo {
  id: string
  userAgent: string | null
  ipAddress: string | null
  createdAt: string
  lastSeenAt: string
  revokedAt: string | null
  live: boolean
}

export interface AdminUserDetail {
  id: string
  email: string
  emailVerifiedAt: string | null
  phoneE164: string | null
  phoneVerifiedAt: string | null
  role: Role
  status: UserStatus
  authProvider: string
  fullName: string
  avatarUrl: string | null
  schoolName: string | null
  subject: string | null
  createdAt: string
  updatedAt: string
  lastLoginAt: string | null
  deletedAt: string | null
  counts: {
    classrooms: number
    students: number
    lessonPlans: number
    aiCalls30d: number
    aiCostUsd30d: number
  }
  recentSessions: AdminSessionInfo[]
  pendingDeletionAt: string | null
}

export type UserTimelineKind = 'session' | 'ai_call' | 'content' | 'audit'

export interface AdminUserTimelineEntry {
  id: string
  kind: UserTimelineKind
  at: string
  summary: string
  refUrl: string | null
}

export type AdminUserTimelineResult = CursorPage<AdminUserTimelineEntry>

export interface TimelineQuery {
  cursor?: string
  limit?: number
}

/** suspend / unsuspend / force-logout / schedule-delete capture a reason. */
export interface ReasonInput {
  reason: string
}

export interface LifecycleActionResult {
  before: unknown
  after: unknown
}

export interface ResetPasswordResult {
  email: string
}

export interface ScheduleDeletionResult {
  dsrId: string
  scheduledFor: string
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export interface DashboardOverview {
  users: { total: number; last24h: number; last7d: number }
  activeUsers: { dau: number; wau: number; mau: number }
  activeClassrooms: number
  aiSpendMtdUsd: number
  topFeatures: Array<{ feature: string; count: number }>
  errorRate: number
  p95Ms: number
  metricsAsOf: string | null
}

export type TrendMetric =
  | 'dau'
  | 'wau'
  | 'mau'
  | 'signups'
  | 'aiCostUsd'
  | 'aiCalls'
  | 'errors'
  | 'p95Ms'
  | 'activeClassrooms'

export interface TrendsQuery {
  metric: TrendMetric
  range?: string
}

export interface TrendPoint {
  date: string
  value: number
}

export interface TrendsResult {
  metric: string
  range: string
  points: TrendPoint[]
}

export interface QueueSummary {
  name: string
  depth: number
  active: number
  completed: number
  failed: number
  delayed: number
  paused: boolean
  deadLetter: number
}

export interface SystemHealth {
  queues: QueueSummary[]
  deadLetterTotal: number
  redis: { usedMemory: string; usedMemoryPercent: number | null }
  postgres: { connections: number }
  aiService: { healthy: boolean; detail: string }
  sentry: { recentIssues: number | null }
  checkedAt: string
}

export interface AnomalyEntry {
  id: string
  at: string
  kind: string
  severity: string
  detail: string
}

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------

export interface AuditSearchQuery {
  adminId?: string
  action?: string
  targetType?: string
  targetId?: string
  impersonating?: boolean
  from?: string
  to?: string
  q?: string
  cursor?: string
  limit?: number
}

export interface AdminAuditEntry {
  id: string
  adminId: string
  action: string
  targetType: string | null
  targetId: string | null
  before: unknown
  after: unknown
  reason: string | null
  impersonating: string | null
  ipAddress: string
  userAgent: string
  requestId: string
  createdAt: string
}

export type AdminAuditSearchResult = CursorPage<AdminAuditEntry>

// ---------------------------------------------------------------------------
// Impersonation
// ---------------------------------------------------------------------------

export interface StartImpersonationInput {
  targetUserId: string
  reason: string
}

export interface ImpersonationStartResult {
  accessToken: string
  expiresIn: number
  impersonationSessionId: string
  expiresAt: string
  targetUser: { id: string; email: string; role: Role; fullName: string }
}

export interface ImpersonationEndResult {
  impersonationSessionId: string
  endedAt: string
}

export interface ActiveImpersonation {
  id: string
  reason: string
  startedAt: string
  expiresAt: string
  impersonator: { id: string; email: string }
  targetUser: { id: string; email: string }
}

// ---------------------------------------------------------------------------
// Saved views
// ---------------------------------------------------------------------------

export interface AdminSavedView {
  id: string
  ownerId: string
  kind: string
  name: string
  filterJson: unknown
  isShared: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateSavedViewInput {
  kind: string
  name: string
  filterJson: Record<string, unknown>
  isShared?: boolean
}

// ---------------------------------------------------------------------------
// Realtime events (backend/src/modules/admin/common/admin-events.ts).
// Emitted as *named* Socket.io events to the rooms below. The client must
// `emit('subscribe', { room })` to receive them.
//   - 'dashboard'        → anomaly.detected, flag.changed
//   - 'impersonations'   → impersonation.started, impersonation.ended
//   - 'exports:<jobId>'  → export.progress
// ---------------------------------------------------------------------------

export type AdminRoom = 'dashboard' | 'impersonations' | `exports:${string}`

export interface ImpersonationStartedEvent {
  type: 'impersonation.started'
  impersonationSessionId: string
  impersonatorId: string
  targetUserId: string
  at: string
}

export interface ImpersonationEndedEvent {
  type: 'impersonation.ended'
  impersonationSessionId: string
  at: string
}

export interface AnomalyDetectedEvent {
  type: 'anomaly.detected'
  anomalyId: string
  kind: string
  severity: string
  at: string
}

export interface FlagChangedEvent {
  type: 'flag.changed'
  key: string
  at: string
}

export interface ExportProgressEvent {
  type: 'export.progress'
  jobId: string
  progress: number
  at: string
}

export interface AdminEventMap {
  'anomaly.detected': AnomalyDetectedEvent
  'impersonation.started': ImpersonationStartedEvent
  'impersonation.ended': ImpersonationEndedEvent
  'flag.changed': FlagChangedEvent
  'export.progress': ExportProgressEvent
}

// ---------------------------------------------------------------------------
// Background jobs (exports, audit exports) — shared status shape
// ---------------------------------------------------------------------------

export type AdminJobState = 'pending' | 'active' | 'completed' | 'failed' | 'unknown'

export interface AdminJobStatus {
  jobId: string
  status: AdminJobState
  progress: number
  signedUrl: string | null
  result: unknown
  error: string | null
}

export interface JobIdResult {
  jobId: string
}

// ---------------------------------------------------------------------------
// Audit extras
// ---------------------------------------------------------------------------

export interface AdminAuditActionCount {
  action: string
  count: number
}

/** Audit export accepts the same filter as search (minus paging). */
export type AuditExportFilter = Omit<AuditSearchQuery, 'cursor' | 'limit'>

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

export interface PermissionCatalogEntry {
  key: string
  description: string
}

export interface PermissionCategory {
  category: string
  permissions: PermissionCatalogEntry[]
}

export interface RolePermissionMapping {
  role: Role
  permissionKeys: string[]
}

export interface UpdateRolePermissionsInput {
  permissionKeys: string[]
}

export interface AdminGrantInfo {
  id: string
  granteeId: string
  granteeEmail: string
  permissionKey: string
  reason: string
  granterId: string
  expiresAt: string
  revokedAt: string | null
  createdAt: string
}

export interface CreateGrantInput {
  granteeId: string
  permissionKey: string
  /** ISO datetime; UI computes it from an expires-in select (max 24h). */
  expiresAt: string
  reason: string
}

// ---------------------------------------------------------------------------
// Feature flags
// ---------------------------------------------------------------------------

export interface FeatureFlagCohort {
  userIds?: string[]
  roles?: Role[]
  emailDomains?: string[]
}

export interface AdminFeatureFlag {
  key: string
  enabled: boolean
  rolloutPercent: number
  rolloutCohort: FeatureFlagCohort | null
  killSwitch: boolean
  description: string
  updatedById: string | null
  updatedAt: string
  createdAt: string
}

export interface UpdateFlagInput {
  enabled?: boolean
  rolloutPercent?: number
  rolloutCohort?: FeatureFlagCohort | null
  description?: string
}

// ---------------------------------------------------------------------------
// Content moderation (backend reports/ai-flags are placeholders today)
// ---------------------------------------------------------------------------

export interface ContentListResponse {
  data: unknown[]
  note?: string
}

export type CommunityPostStatus = 'PUBLISHED' | 'HIDDEN' | 'REMOVED' | 'PENDING'

export interface ModeratedPost {
  id: string
  status: CommunityPostStatus
  title: string
  authorId: string
}

// ---------------------------------------------------------------------------
// AI operations
// ---------------------------------------------------------------------------

export type AiCostGroupBy = 'feature' | 'model' | 'user'

export interface AiCostsQuery {
  range?: string
  groupBy?: AiCostGroupBy
}

export interface AiCostRow {
  key: string
  costUsd: number
  inputTokens: number
  outputTokens: number
  callCount: number
}

export interface AiCostsResult {
  range: string
  groupBy: AiCostGroupBy
  totalCostUsd: number
  rows: AiCostRow[]
}

export interface AiTopUser {
  userId: string | null
  email: string | null
  costUsd: number
  callCount: number
}

export interface PromptVersionsResponse {
  available: boolean
  versions: unknown
}

export interface BudgetOverrideInput {
  date: string
  newBudgetUsd: number
  reason: string
}

export interface AiBudgetOverrideResult {
  date: string
  newBudgetUsd: number
  reason: string
  setAt: string
}

// ---------------------------------------------------------------------------
// Ops — queues / db / cache
// ---------------------------------------------------------------------------

export type QueueJobState = 'failed' | 'active' | 'delayed' | 'completed' | 'waiting'

export interface QueueJobsQuery {
  state?: QueueJobState
  limit?: number
}

export interface QueueJobInfo {
  id: string
  name: string
  state: string
  attemptsMade: number
  progress: number
  failedReason: string | null
  timestamp: string
}

export interface SlowQuery {
  query: string
  calls: number
  meanExecMs: number
  totalExecMs: number
}

export interface SlowQueriesResponse {
  available: boolean
  queries: SlowQuery[]
}

export interface DbConnectionSummary {
  total: number
  byState: Record<string, number>
}

export interface CacheStats {
  usedMemory: string
  usedMemoryBytes: number
  maxMemoryBytes: number
  usedMemoryPercent: number | null
  connectedClients: number
  keyspaceHits: number
  keyspaceMisses: number
  hitRate: number | null
}

export interface CacheDeleteInput {
  pattern: string
}

export interface CacheDeleteResponse {
  deleted: number
}

// ---------------------------------------------------------------------------
// GDPR
// ---------------------------------------------------------------------------

export type DSRKind = 'EXPORT' | 'DELETE'
export type DSRStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'FAILED'

export interface GdprRequestsQuery {
  status?: 'pending' | 'in_progress' | 'completed' | 'cancelled' | 'failed'
}

export interface DsrInfo {
  id: string
  userId: string
  kind: DSRKind
  status: DSRStatus
  requestedAt: string
  scheduledFor: string | null
  completedAt: string | null
  resultFileKey: string | null
  handledById: string | null
}
