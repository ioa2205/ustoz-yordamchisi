'use client'

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { qk } from '@/lib/query/keys'
import { adminApi } from '../api/client'
import type {
  AiCostsQuery,
  AuditSearchQuery,
  CreateGrantInput,
  GdprRequestsQuery,
  QueueJobsQuery,
  Role,
  TrendsQuery,
  UpdateFlagInput,
  UserListQuery,
} from '../api/types'

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export function useAdminUsers(params: UserListQuery = {}) {
  return useInfiniteQuery({
    queryKey: qk.admin.users(params),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      adminApi.users.list(pageParam ? { ...params, cursor: pageParam } : params),
    getNextPageParam: (last) => last.pageInfo.nextCursor ?? undefined,
  })
}

export function useAdminUser(id: string | undefined) {
  return useQuery({
    queryKey: id ? qk.admin.user(id) : ['__noop__'],
    enabled: Boolean(id),
    queryFn: () => adminApi.users.detail(id!),
  })
}

export function useAdminUserTimeline(id: string | undefined) {
  return useInfiniteQuery({
    queryKey: id ? qk.admin.userTimeline(id) : ['__noop__'],
    enabled: Boolean(id),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      adminApi.users.timeline(id!, pageParam ? { cursor: pageParam } : undefined),
    getNextPageParam: (last) => last.pageInfo.nextCursor ?? undefined,
  })
}

export function useAdminUserSessions(id: string | undefined) {
  return useQuery({
    queryKey: id ? qk.admin.userSessions(id) : ['__noop__'],
    enabled: Boolean(id),
    queryFn: () => adminApi.users.sessions(id!),
  })
}

type LifecycleVars = { id: string; reason: string }

/** Destructive lifecycle actions: pessimistic, reason-required, invalidate after success. */
export function useUserLifecycle() {
  const qc = useQueryClient()
  const invalidate = (id: string) => {
    void qc.invalidateQueries({ queryKey: qk.admin.user(id) })
    void qc.invalidateQueries({ queryKey: ['admin', 'users'] })
  }

  const suspend = useMutation({
    mutationFn: ({ id, reason }: LifecycleVars) => adminApi.users.suspend(id, reason),
    onSuccess: (_d, { id }) => invalidate(id),
  })
  const unsuspend = useMutation({
    mutationFn: ({ id, reason }: LifecycleVars) => adminApi.users.unsuspend(id, reason),
    onSuccess: (_d, { id }) => invalidate(id),
  })
  const forceLogout = useMutation({
    mutationFn: ({ id, reason }: LifecycleVars) => adminApi.users.forceLogout(id, reason),
    onSuccess: (_d, { id }) => invalidate(id),
  })
  const resetPassword = useMutation({
    mutationFn: ({ id, reason }: LifecycleVars) => adminApi.users.resetPassword(id, reason),
  })
  const scheduleDelete = useMutation({
    mutationFn: ({ id, reason }: LifecycleVars) => adminApi.users.scheduleDelete(id, reason),
    onSuccess: (_d, { id }) => invalidate(id),
  })

  return { suspend, unsuspend, forceLogout, resetPassword, scheduleDelete }
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export function useDashboardOverview() {
  return useQuery({
    queryKey: qk.admin.dashboard.overview(),
    queryFn: () => adminApi.dashboard.overview(),
  })
}

export function useDashboardTrends(query: TrendsQuery) {
  return useQuery({
    queryKey: qk.admin.dashboard.trends(query),
    queryFn: () => adminApi.dashboard.trends(query),
  })
}

export function useSystemHealth() {
  return useQuery({
    queryKey: qk.admin.dashboard.systemHealth(),
    queryFn: () => adminApi.dashboard.systemHealth(),
    refetchInterval: 30_000,
  })
}

export function useAnomalies() {
  return useQuery({
    queryKey: qk.admin.dashboard.anomalies(),
    queryFn: () => adminApi.dashboard.anomalies(),
  })
}

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------

export function useAdminAudit(params: AuditSearchQuery = {}) {
  return useInfiniteQuery({
    queryKey: qk.admin.audit(params),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      adminApi.audit.search(pageParam ? { ...params, cursor: pageParam } : params),
    getNextPageParam: (last) => last.pageInfo.nextCursor ?? undefined,
  })
}

// ---------------------------------------------------------------------------
// Impersonation list + saved views (mutations live in feature folders)
// ---------------------------------------------------------------------------

export function useActiveImpersonations() {
  return useQuery({
    queryKey: qk.admin.impersonation.active(),
    queryFn: () => adminApi.impersonation.active(),
  })
}

export function useSavedViews(kind?: string) {
  return useQuery({
    queryKey: qk.admin.savedViews(kind),
    queryFn: () => adminApi.savedViews.list(kind),
  })
}

// ---------------------------------------------------------------------------
// Audit extras
// ---------------------------------------------------------------------------

export function useAuditActions() {
  return useQuery({
    queryKey: qk.admin.auditActions(),
    queryFn: () => adminApi.audit.actions(),
    staleTime: 5 * 60_000,
  })
}

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

export function usePermissionCatalog() {
  return useQuery({
    queryKey: qk.admin.permissions.catalog(),
    queryFn: () => adminApi.permissions.catalog(),
    staleTime: 5 * 60_000,
  })
}

export function useRoleMatrix() {
  return useQuery({
    queryKey: qk.admin.permissions.roles(),
    queryFn: () => adminApi.permissions.roles(),
  })
}

export function useActiveGrants() {
  return useQuery({
    queryKey: qk.admin.permissions.grants(),
    queryFn: () => adminApi.permissions.activeGrants(),
  })
}

export function usePermissionMutations() {
  const qc = useQueryClient()
  const updateRole = useMutation({
    mutationFn: ({ role, permissionKeys }: { role: Role; permissionKeys: string[] }) =>
      adminApi.permissions.updateRole(role, permissionKeys),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.admin.permissions.roles() }),
  })
  const createGrant = useMutation({
    mutationFn: (body: CreateGrantInput) => adminApi.permissions.createGrant(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.admin.permissions.grants() }),
  })
  const revokeGrant = useMutation({
    mutationFn: (id: string) => adminApi.permissions.revokeGrant(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.admin.permissions.grants() }),
  })
  return { updateRole, createGrant, revokeGrant }
}

// ---------------------------------------------------------------------------
// Feature flags
// ---------------------------------------------------------------------------

export function useFlags() {
  return useQuery({
    queryKey: qk.admin.flags.list(),
    queryFn: () => adminApi.flags.list(),
  })
}

export function useFlagMutations() {
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: qk.admin.flags.list() })
  const update = useMutation({
    mutationFn: ({ key, body }: { key: string; body: UpdateFlagInput }) =>
      adminApi.flags.update(key, body),
    onSuccess: invalidate,
  })
  const killswitch = useMutation({
    mutationFn: ({ key, enabled }: { key: string; enabled: boolean }) =>
      adminApi.flags.killswitch(key, enabled),
    onSuccess: invalidate,
  })
  return { update, killswitch }
}

// ---------------------------------------------------------------------------
// Content moderation
// ---------------------------------------------------------------------------

export function useContentReports() {
  return useQuery({ queryKey: qk.admin.content.reports(), queryFn: () => adminApi.content.reports() })
}

export function useContentAiFlags() {
  return useQuery({ queryKey: qk.admin.content.aiFlags(), queryFn: () => adminApi.content.aiFlags() })
}

// ---------------------------------------------------------------------------
// AI operations
// ---------------------------------------------------------------------------

export function useAiCosts(query: AiCostsQuery) {
  return useQuery({ queryKey: qk.admin.ai.costs(query), queryFn: () => adminApi.ai.costs(query) })
}

export function useAiTopUsers(range = '7d', limit = 25) {
  return useQuery({
    queryKey: qk.admin.ai.topUsers({ range, limit }),
    queryFn: () => adminApi.ai.topUsers(range, limit),
  })
}

export function usePromptVersions() {
  return useQuery({
    queryKey: qk.admin.ai.promptVersions(),
    queryFn: () => adminApi.ai.promptVersions(),
    staleTime: 5 * 60_000,
  })
}

export function useAiMutations() {
  const retryJob = useMutation({ mutationFn: (jobId: string) => adminApi.ai.retryJob(jobId) })
  const overrideBudget = useMutation({
    mutationFn: (body: { date: string; newBudgetUsd: number; reason: string }) =>
      adminApi.ai.overrideBudget(body),
  })
  return { retryJob, overrideBudget }
}

// ---------------------------------------------------------------------------
// Ops
// ---------------------------------------------------------------------------

export function useQueues() {
  return useQuery({
    queryKey: qk.admin.ops.queues(),
    queryFn: () => adminApi.ops.queues(),
    refetchInterval: 15_000,
  })
}

export function useQueueJobs(name: string | undefined, query?: QueueJobsQuery) {
  return useQuery({
    queryKey: name ? qk.admin.ops.queueJobs(name, query) : ['__noop__'],
    enabled: Boolean(name),
    queryFn: () => adminApi.ops.queueJobs(name!, query),
  })
}

export function useSlowQueries(limit = 20) {
  return useQuery({
    queryKey: qk.admin.ops.slowQueries(limit),
    queryFn: () => adminApi.ops.slowQueries(limit),
  })
}

export function useDbConnections() {
  return useQuery({
    queryKey: qk.admin.ops.dbConnections(),
    queryFn: () => adminApi.ops.dbConnections(),
    refetchInterval: 15_000,
  })
}

export function useCacheStats() {
  return useQuery({
    queryKey: qk.admin.ops.cacheStats(),
    queryFn: () => adminApi.ops.cacheStats(),
    refetchInterval: 15_000,
  })
}

export function useOpsMutations() {
  const qc = useQueryClient()
  const retryQueueJob = useMutation({
    mutationFn: ({ name, jobId }: { name: string; jobId: string }) =>
      adminApi.ops.retryJob(name, jobId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'ops'] }),
  })
  const drainQueue = useMutation({
    mutationFn: (name: string) => adminApi.ops.drainQueue(name),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'ops'] }),
  })
  const deleteCacheKeys = useMutation({
    mutationFn: (pattern: string) => adminApi.ops.deleteCacheKeys(pattern),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.admin.ops.cacheStats() }),
  })
  return { retryQueueJob, drainQueue, deleteCacheKeys }
}

// ---------------------------------------------------------------------------
// GDPR
// ---------------------------------------------------------------------------

export function useDsrRequests(query?: GdprRequestsQuery) {
  return useQuery({
    queryKey: qk.admin.gdpr(query),
    queryFn: () => adminApi.gdpr.requests(query),
  })
}

export function useCancelDsr() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => adminApi.gdpr.cancel(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'gdpr'] }),
  })
}
