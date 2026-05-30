/**
 * Typed admin API facade.
 *
 * We route every admin request through the shared `api` openapi-fetch client so
 * the full middleware stack (bearer auth, 401 refresh, telemetry breadcrumbs,
 * error normalization) applies for free. The generated `ApiPaths` only knows
 * `/admin/users`, so we go through a deliberately loosened handle and re-attach
 * precise types from `./types`. Call sites stay fully typed; the looseness is
 * contained to this file.
 */
import { api, call } from '@/lib/api/client'
import type {
  AdminAuditEntry,
  AdminAuditActionCount,
  AdminAuditSearchResult,
  AdminFeatureFlag,
  AdminGrantInfo,
  AdminJobStatus,
  AdminSavedView,
  AdminUserDetail,
  AdminUserListResult,
  AdminUserTimelineResult,
  AdminSessionInfo,
  AdminWhoami,
  ActiveImpersonation,
  AiBudgetOverrideResult,
  AiCostsQuery,
  AiCostsResult,
  AiTopUser,
  AnomalyEntry,
  AuditExportFilter,
  AuditSearchQuery,
  BudgetOverrideInput,
  CacheDeleteResponse,
  CacheStats,
  ContentListResponse,
  CreateGrantInput,
  CreateSavedViewInput,
  DashboardOverview,
  DbConnectionSummary,
  DsrInfo,
  GdprRequestsQuery,
  ImpersonationEndResult,
  ImpersonationStartResult,
  JobIdResult,
  LifecycleActionResult,
  ModeratedPost,
  PermissionCategory,
  PromptVersionsResponse,
  QueueJobInfo,
  QueueJobsQuery,
  QueueSummary,
  ResetPasswordResult,
  RolePermissionMapping,
  ScheduleDeletionResult,
  SlowQueriesResponse,
  StartImpersonationInput,
  SystemHealth,
  TimelineQuery,
  TrendsQuery,
  TrendsResult,
  UpdateFlagInput,
  UserListQuery,
  Role,
} from './types'

type Query = Record<string, unknown>

interface FetchResult<T> {
  data?: T
  error?: unknown
  response: Response
}

interface LooseClient {
  GET: (path: string, init?: unknown) => Promise<FetchResult<unknown>>
  POST: (path: string, init?: unknown) => Promise<FetchResult<unknown>>
  PATCH: (path: string, init?: unknown) => Promise<FetchResult<unknown>>
  DELETE: (path: string, init?: unknown) => Promise<FetchResult<unknown>>
}

const loose = api as unknown as LooseClient

/** Drop undefined query values so they don't serialize as `?x=undefined`. */
function clean(query: object | undefined): Query | undefined {
  if (!query) return undefined
  const out: Query = {}
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') out[k] = v
  }
  return Object.keys(out).length ? out : undefined
}

function get<T>(path: string, query?: object): Promise<T> {
  return call(loose.GET(path, { params: { query: clean(query) } })) as Promise<T>
}
function post<T>(path: string, body?: unknown): Promise<T> {
  return call(loose.POST(path, body === undefined ? undefined : { body })) as Promise<T>
}
function patch<T>(path: string, body?: unknown): Promise<T> {
  return call(loose.PATCH(path, body === undefined ? undefined : { body })) as Promise<T>
}
function del<T>(path: string, body?: unknown): Promise<T> {
  return call(loose.DELETE(path, body === undefined ? undefined : { body })) as Promise<T>
}

export const adminApi = {
  whoami: () => get<AdminWhoami>('/admin/whoami'),

  users: {
    list: (query?: UserListQuery) => get<AdminUserListResult>('/admin/users', query),
    detail: (id: string) => get<AdminUserDetail>(`/admin/users/${id}`),
    timeline: (id: string, query?: TimelineQuery) =>
      get<AdminUserTimelineResult>(`/admin/users/${id}/timeline`, query),
    sessions: (id: string) => get<AdminSessionInfo[]>(`/admin/users/${id}/sessions`),
    suspend: (id: string, reason: string) =>
      post<LifecycleActionResult>(`/admin/users/${id}/suspend`, { reason }),
    unsuspend: (id: string, reason: string) =>
      post<LifecycleActionResult>(`/admin/users/${id}/unsuspend`, { reason }),
    forceLogout: (id: string, reason: string) =>
      post<LifecycleActionResult>(`/admin/users/${id}/force-logout`, { reason }),
    resetPassword: (id: string, reason: string) =>
      post<ResetPasswordResult>(`/admin/users/${id}/reset-password`, { reason }),
    scheduleDelete: (id: string, reason: string) =>
      del<ScheduleDeletionResult>(`/admin/users/${id}`, { reason }),
  },

  dashboard: {
    overview: () => get<DashboardOverview>('/admin/dashboard/overview'),
    trends: (query: TrendsQuery) => get<TrendsResult>('/admin/dashboard/trends', query),
    systemHealth: () => get<SystemHealth>('/admin/dashboard/system-health'),
    anomalies: () => get<AnomalyEntry[]>('/admin/dashboard/anomalies'),
  },

  audit: {
    search: (query?: AuditSearchQuery) => get<AdminAuditSearchResult>('/admin/audit', query),
    actions: () => get<AdminAuditActionCount[]>('/admin/audit/actions'),
    detail: (id: string) => get<AdminAuditEntry>(`/admin/audit/${id}`),
    createExport: (filter?: AuditExportFilter) =>
      post<JobIdResult>('/admin/audit/exports', { filter }),
    exportStatus: (jobId: string) => get<AdminJobStatus>(`/admin/audit/exports/${jobId}`),
  },

  permissions: {
    catalog: () => get<PermissionCategory[]>('/admin/permissions'),
    roles: () => get<RolePermissionMapping[]>('/admin/permissions/roles'),
    updateRole: (role: Role, permissionKeys: string[]) =>
      patch<RolePermissionMapping>(`/admin/permissions/roles/${role}`, { permissionKeys }),
    activeGrants: () => get<AdminGrantInfo[]>('/admin/permissions/grants/active'),
    createGrant: (body: CreateGrantInput) => post<AdminGrantInfo>('/admin/permissions/grants', body),
    revokeGrant: (id: string) => del<AdminGrantInfo>(`/admin/permissions/grants/${id}`),
  },

  flags: {
    list: () => get<AdminFeatureFlag[]>('/admin/flags'),
    detail: (key: string) => get<AdminFeatureFlag>(`/admin/flags/${key}`),
    update: (key: string, body: UpdateFlagInput) =>
      patch<AdminFeatureFlag>(`/admin/flags/${key}`, body),
    killswitch: (key: string, enabled: boolean) =>
      post<AdminFeatureFlag>(`/admin/flags/${key}/killswitch`, { enabled }),
  },

  content: {
    reports: () => get<ContentListResponse>('/admin/content/reports'),
    aiFlags: () => get<ContentListResponse>('/admin/content/ai-flags'),
    hidePost: (id: string) => post<ModeratedPost>(`/admin/content/posts/${id}/hide`),
    unhidePost: (id: string) => post<ModeratedPost>(`/admin/content/posts/${id}/unhide`),
    deletePost: (id: string) => post<ModeratedPost>(`/admin/content/posts/${id}/delete`),
  },

  ai: {
    costs: (query?: AiCostsQuery) => get<AiCostsResult>('/admin/ai/costs', query),
    topUsers: (range?: string, limit?: number) =>
      get<AiTopUser[]>('/admin/ai/usage/users/top', { range, limit }),
    promptVersions: () => get<PromptVersionsResponse>('/admin/ai/prompt-versions'),
    retryJob: (jobId: string) => post<{ retried: true }>(`/admin/ai/jobs/${jobId}/retry`),
    overrideBudget: (body: BudgetOverrideInput) =>
      post<AiBudgetOverrideResult>('/admin/ai/budget/override', body),
  },

  ops: {
    queues: () => get<QueueSummary[]>('/admin/ops/queues'),
    queueJobs: (name: string, query?: QueueJobsQuery) =>
      get<QueueJobInfo[]>(`/admin/ops/queues/${name}/jobs`, query),
    retryJob: (name: string, jobId: string) =>
      post<{ retried: true }>(`/admin/ops/queues/${name}/jobs/${jobId}/retry`),
    drainQueue: (name: string) => post<{ drained: true }>(`/admin/ops/queues/${name}/drain`),
    slowQueries: (limit?: number) =>
      get<SlowQueriesResponse>('/admin/ops/db/slow-queries', limit ? { limit } : undefined),
    dbConnections: () => get<DbConnectionSummary>('/admin/ops/db/connections'),
    cacheStats: () => get<CacheStats>('/admin/ops/cache/stats'),
    deleteCacheKeys: (pattern: string) =>
      del<CacheDeleteResponse>('/admin/ops/cache/keys', { pattern }),
  },

  gdpr: {
    requests: (query?: GdprRequestsQuery) => get<DsrInfo[]>('/admin/gdpr/requests', query),
    cancel: (id: string) => post<DsrInfo>(`/admin/gdpr/requests/${id}/cancel`),
  },

  exports: {
    users: (filter?: Record<string, unknown>) =>
      post<JobIdResult>('/admin/exports/users', { filter }),
    aiUsage: (filter?: Record<string, unknown>) =>
      post<JobIdResult>('/admin/exports/ai-usage', { filter }),
    status: (jobId: string) => get<AdminJobStatus>(`/admin/exports/${jobId}`),
  },

  impersonation: {
    start: (body: StartImpersonationInput) =>
      post<ImpersonationStartResult>('/admin/impersonation/start', body),
    end: () => post<ImpersonationEndResult>('/admin/impersonation/end'),
    active: () => get<ActiveImpersonation[]>('/admin/impersonation/active'),
  },

  savedViews: {
    list: (kind?: string) =>
      get<AdminSavedView[]>('/admin/saved-views', kind ? { kind } : undefined),
    create: (body: CreateSavedViewInput) => post<AdminSavedView>('/admin/saved-views', body),
  },
}
