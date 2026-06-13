'use client'

import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { qk } from '@/lib/query/keys'
import { AdminShell } from '@/features/admin/shell/AdminShell'
import { OverviewCards } from '@/features/admin/overview/OverviewCards'
import { AnomaliesFeed } from '@/features/admin/overview/AnomaliesFeed'
import { TrendsChart } from '@/features/admin/overview/TrendsChart'
import { RecentAdminActivity } from '@/features/admin/overview/RecentAdminActivity'
import { AdminPageHeader } from '@/features/admin/components/AdminPageHeader'
import { UsersPageClient } from '@/features/admin/users/UsersPageClient'
import { AuditPageClient } from '@/features/admin/audit/AuditPageClient'
import { PermissionsPageClient } from '@/features/admin/permissions/PermissionsPageClient'
import { FlagsPageClient } from '@/features/admin/flags/FlagsPageClient'
import { AiPageClient } from '@/features/admin/ai/AiPageClient'
import { ContentPageClient } from '@/features/admin/content/ContentPageClient'
import { GdprPageClient } from '@/features/admin/gdpr/GdprPageClient'
import { QueuesPageClient } from '@/features/admin/ops/QueuesPageClient'
import { DbPageClient } from '@/features/admin/ops/DbPageClient'
import { CachePageClient } from '@/features/admin/ops/CachePageClient'
import { PERMISSION_KEYS, type Role } from '@/features/admin/api/types'

/* ------------------------------------------------------------------ mock data */

const now = Date.now()
const ago = (mins: number) => new Date(now - mins * 60_000).toISOString()
const days = (n: number) => new Date(now - n * 86_400_000).toISOString()

function trend(base: number, spread: number) {
  const points = []
  for (let i = 29; i >= 0; i--) {
    const wobble = Math.sin(i / 3) * spread + ((i * 37) % spread)
    points.push({ date: days(i).slice(0, 10), value: Math.max(0, Math.round(base + wobble)) })
  }
  return points
}

const USERS = [
  { id: 'u_8fa31c02', email: 'malika.tosheva@maktab.uz', fullName: 'Malika Tosheva', role: 'TEACHER', status: 'ACTIVE', createdAt: days(210), lastLoginAt: ago(12), deletedAt: null },
  { id: 'u_2bd9e4f1', email: 'rustam.k@school7.uz', fullName: 'Rustam Karimov', role: 'TEACHER', status: 'ACTIVE', createdAt: days(180), lastLoginAt: ago(95), deletedAt: null },
  { id: 'u_77c1a930', email: 'support@ustoz.uz', fullName: 'Support Desk', role: 'SUPPORT', status: 'ACTIVE', createdAt: days(320), lastLoginAt: ago(4), deletedAt: null },
  { id: 'u_55e0bb12', email: 'aziza.n@lyceum.uz', fullName: 'Aziza Nazarova', role: 'TEACHER', status: 'PENDING_VERIFICATION', createdAt: days(2), lastLoginAt: null, deletedAt: null },
  { id: 'u_91ff7a44', email: 'jamshid.ops@ustoz.uz', fullName: 'Jamshid (Ops)', role: 'OPS', status: 'ACTIVE', createdAt: days(400), lastLoginAt: ago(33), deletedAt: null },
  { id: 'u_3a6c8d77', email: 'spammer99@temp.mail', fullName: 'Flagged Account', role: 'TEACHER', status: 'SUSPENDED', createdAt: days(40), lastLoginAt: ago(2880), deletedAt: null },
  { id: 'u_0db4f261', email: 'nodira.s@maktab12.uz', fullName: 'Nodira Saidova', role: 'TEACHER', status: 'ACTIVE', createdAt: days(140), lastLoginAt: ago(220), deletedAt: null },
  { id: 'u_e1c93b08', email: 'student.demo@ustoz.uz', fullName: 'Demo Student', role: 'STUDENT', status: 'DEACTIVATED', createdAt: days(95), lastLoginAt: ago(14400), deletedAt: null },
  { id: 'u_6f2a17cd', email: 'security@ustoz.uz', fullName: 'Security Lead', role: 'SECURITY', status: 'ACTIVE', createdAt: days(500), lastLoginAt: ago(58), deletedAt: null },
  { id: 'u_b820e5a3', email: 'product.viewer@ustoz.uz', fullName: 'Product Viewer', role: 'PRODUCT_VIEWER', status: 'ACTIVE', createdAt: days(260), lastLoginAt: ago(740), deletedAt: null },
  { id: 'u_47de9012', email: 'gulnoza.r@school3.uz', fullName: 'Gulnoza Rashidova', role: 'TEACHER', status: 'ACTIVE', createdAt: days(70), lastLoginAt: ago(180), deletedAt: null },
  { id: 'u_aa10ff58', email: 'bekzod.admin@ustoz.uz', fullName: 'Bekzod (Admin)', role: 'ADMIN', status: 'ACTIVE', createdAt: days(610), lastLoginAt: ago(8), deletedAt: null },
]

const AUDIT = [
  { id: 'a_01', adminId: 'bekzod', action: 'user.suspend', targetType: 'user', targetId: 'u_3a6c8d77abf', before: { status: 'ACTIVE' }, after: { status: 'SUSPENDED' }, reason: 'Confirmed spam — bulk fake classroom invites flagged by anomaly detector.', impersonating: null, ipAddress: '195.158.16.42', userAgent: 'Mozilla/5.0', requestId: 'req_7f3c9a21b8e04d6f', createdAt: ago(7) },
  { id: 'a_02', adminId: 'support', action: 'user.impersonate', targetType: 'user', targetId: 'u_2bd9e4f1cd0', before: {}, after: {}, reason: 'Reproducing gradebook export bug reported in ticket SUP-2291.', impersonating: 'imp_5521', ipAddress: '84.54.96.11', userAgent: 'Mozilla/5.0', requestId: 'req_1a9d44c70f23e8b1', createdAt: ago(26) },
  { id: 'a_03', adminId: 'bekzod', action: 'flags.killswitch', targetType: 'flag', targetId: 'ai_quiz_v2', before: { killSwitch: false }, after: { killSwitch: true }, reason: 'Elevated 5xx from quiz generation — engaging kill switch while we investigate.', impersonating: null, ipAddress: '195.158.16.42', userAgent: 'Mozilla/5.0', requestId: 'req_b2e8137744aa90c5', createdAt: ago(64) },
  { id: 'a_04', adminId: 'jamshid', action: 'ops.queue.drain', targetType: 'queue', targetId: 'email-dispatch', before: { depth: 4120 }, after: { depth: 0 }, reason: 'Draining stuck email-dispatch backlog after SMTP provider outage recovery.', impersonating: null, ipAddress: '213.230.79.5', userAgent: 'Mozilla/5.0', requestId: 'req_99c1ab02de774f10', createdAt: ago(140) },
  { id: 'a_05', adminId: 'security', action: 'user.force_logout', targetType: 'user', targetId: 'u_0db4f261aa7', before: {}, after: {}, reason: 'Suspicious session from new geo — forcing re-auth as a precaution.', impersonating: null, ipAddress: '84.54.96.11', userAgent: 'Mozilla/5.0', requestId: 'req_44ad7c9912ef3b08', createdAt: ago(300) },
  { id: 'a_06', adminId: 'bekzod', action: 'permissions.role_update', targetType: 'role', targetId: 'SUPPORT', before: { count: 6 }, after: { count: 7 }, reason: 'Granting SUPPORT read access to the audit log per security review SR-14.', impersonating: null, ipAddress: '195.158.16.42', userAgent: 'Mozilla/5.0', requestId: 'req_0c71e9f3a5bb4d22', createdAt: ago(520) },
  { id: 'a_07', adminId: 'jamshid', action: 'ops.cache.delete', targetType: 'cache', targetId: 'lessons:*', before: { keys: 2310 }, after: { keys: 0 }, reason: 'Purging stale lesson cache after the curriculum schema migration.', impersonating: null, ipAddress: '213.230.79.5', userAgent: 'Mozilla/5.0', requestId: 'req_ee20fa1188cc7790', createdAt: ago(900) },
]

const ANOMALIES = [
  { id: 'an_1', at: ago(3), kind: 'ai_spend_spike', severity: 'high', detail: 'AI spend 3.1× the 7-day mean in the last hour' },
  { id: 'an_2', at: ago(18), kind: 'failed_logins', severity: 'medium', detail: '42 failed logins from a single ASN' },
  { id: 'an_3', at: ago(52), kind: 'dead_letter_growth', severity: 'critical', detail: 'lesson-generate dead-letter queue +120 in 10m' },
  { id: 'an_4', at: ago(130), kind: 'signup_drop', severity: 'low', detail: 'Signups 30% below the weekday baseline' },
  { id: 'an_5', at: ago(260), kind: 'p95_latency', severity: 'medium', detail: 'API p95 above 800ms for 6 consecutive minutes' },
]

const FLAGS = [
  { key: 'ai_lesson_streaming', enabled: true, rolloutPercent: 100, rolloutCohort: null, killSwitch: false, description: 'Token-by-token streaming for lesson generation.', updatedById: null, updatedAt: ago(200), createdAt: days(60) },
  { key: 'ai_quiz_v2', enabled: false, rolloutPercent: 25, rolloutCohort: { roles: ['ADMIN'] as Role[] }, killSwitch: true, description: 'Next-gen quiz generation pipeline (currently killed).', updatedById: null, updatedAt: ago(64), createdAt: days(30) },
  { key: 'classroom_realtime_v3', enabled: true, rolloutPercent: 60, rolloutCohort: { emailDomains: ['maktab.uz'] }, killSwitch: false, description: 'New realtime classroom presence layer.', updatedById: null, updatedAt: ago(1400), createdAt: days(20) },
  { key: 'community_threads', enabled: true, rolloutPercent: 100, rolloutCohort: null, killSwitch: false, description: 'Teacher community discussion threads.', updatedById: null, updatedAt: days(5), createdAt: days(120) },
  { key: 'scribe_speaker_labels', enabled: false, rolloutPercent: 10, rolloutCohort: { roles: ['TEACHER'] as Role[] }, killSwitch: false, description: 'Speaker diarization labels in ClassScribe transcripts.', updatedById: null, updatedAt: days(2), createdAt: days(10) },
  { key: 'gcal_two_way_sync', enabled: true, rolloutPercent: 80, rolloutCohort: null, killSwitch: false, description: 'Two-way Google Calendar synchronization.', updatedById: null, updatedAt: ago(700), createdAt: days(45) },
]

const ALL_ROLES: Role[] = ['TEACHER', 'STUDENT', 'SUPPORT', 'OPS', 'PRODUCT_VIEWER', 'SECURITY', 'ADMIN', 'SUPERADMIN']
const ROLE_MATRIX = ALL_ROLES.map((role) => ({
  role,
  permissionKeys:
    role === 'SUPERADMIN'
      ? [...PERMISSION_KEYS]
      : role === 'ADMIN'
        ? PERMISSION_KEYS.filter((_, i) => i % 5 !== 0)
        : role === 'SUPPORT'
          ? ['users:read', 'audit:read']
          : role === 'OPS'
            ? ['ops:queue_admin', 'ops:db_inspect', 'ops:cache_admin']
            : role === 'SECURITY'
              ? ['users:read', 'audit:read', 'users:force_logout']
              : role === 'PRODUCT_VIEWER'
                ? ['ai:view_costs', 'flags:read']
                : [],
}))

const CATALOG = [
  { category: 'Users', permissions: PERMISSION_KEYS.filter((k) => k.startsWith('users:')).map((key) => ({ key, description: `Permission to ${key.split(':')[1]?.replace('_', ' ')} users.` })) },
  { category: 'Operations', permissions: PERMISSION_KEYS.filter((k) => k.startsWith('ops:')).map((key) => ({ key, description: `Operations: ${key.split(':')[1]?.replace('_', ' ')}.` })) },
]

const AI_COSTS = {
  range: '30d',
  groupBy: 'feature',
  totalCostUsd: 1284.55,
  rows: [
    { key: 'lesson_generate', costUsd: 642.1, inputTokens: 12_000_000, outputTokens: 3_400_000, callCount: 8420 },
    { key: 'quiz_generate', costUsd: 318.44, inputTokens: 6_100_000, outputTokens: 1_900_000, callCount: 5110 },
    { key: 'scribe_summary', costUsd: 188.2, inputTokens: 4_200_000, outputTokens: 980_000, callCount: 2240 },
    { key: 'resource_generate', costUsd: 95.61, inputTokens: 1_800_000, outputTokens: 520_000, callCount: 1830 },
    { key: 'presentation_generate', costUsd: 40.2, inputTokens: 900_000, outputTokens: 240_000, callCount: 610 },
  ],
}
const AI_TOP_USERS = [
  { userId: 'u_8fa31c02', email: 'malika.tosheva@maktab.uz', costUsd: 84.2, callCount: 540 },
  { userId: 'u_2bd9e4f1', email: 'rustam.k@school7.uz', costUsd: 61.4, callCount: 410 },
  { userId: 'u_0db4f261', email: 'nodira.s@maktab12.uz', costUsd: 48.9, callCount: 360 },
  { userId: 'u_47de9012', email: 'gulnoza.r@school3.uz', costUsd: 37.1, callCount: 280 },
  { userId: 'u_55e0bb12', email: 'aziza.n@lyceum.uz', costUsd: 22.5, callCount: 150 },
]
const QUEUES = [
  { name: 'lesson-generate', depth: 12, active: 3, completed: 18420, failed: 2, delayed: 1, paused: false, deadLetter: 0 },
  { name: 'quiz-generate', depth: 4, active: 1, completed: 9310, failed: 0, delayed: 0, paused: false, deadLetter: 0 },
  { name: 'scribe-summary', depth: 0, active: 0, completed: 2240, failed: 5, delayed: 2, paused: false, deadLetter: 3 },
  { name: 'email-dispatch', depth: 120, active: 8, completed: 50120, failed: 0, delayed: 0, paused: true, deadLetter: 0 },
  { name: 'gcal-sync', depth: 2, active: 0, completed: 4100, failed: 0, delayed: 0, paused: false, deadLetter: 0 },
  { name: 'export-build', depth: 0, active: 0, completed: 310, failed: 1, delayed: 0, paused: false, deadLetter: 0 },
]
const SLOW_QUERIES = {
  available: true,
  queries: [
    { query: 'SELECT * FROM "LessonPlan" WHERE "teacherId" = $1 ORDER BY "createdAt" DESC', calls: 18420, meanExecMs: 42.5, totalExecMs: 783_000 },
    { query: 'SELECT count(*) FROM "Grade" g JOIN "Enrollment" e ON e.id = g."enrollmentId"', calls: 9120, meanExecMs: 31.2, totalExecMs: 284_000 },
    { query: 'UPDATE "AuditLog" SET "indexedAt" = now() WHERE "id" = ANY($1)', calls: 4100, meanExecMs: 18.7, totalExecMs: 76_600 },
    { query: 'SELECT * FROM "Notification" WHERE "userId" = $1 AND "readAt" IS NULL', calls: 31200, meanExecMs: 6.4, totalExecMs: 199_680 },
  ],
}
const DSR_REQUESTS = [
  { id: 'dsr_1', userId: 'u_3a6c8d77abf0', kind: 'DELETE', status: 'PENDING', requestedAt: days(1), scheduledFor: new Date(now + 29 * 86_400_000).toISOString(), completedAt: null, resultFileKey: null, handledById: null },
  { id: 'dsr_2', userId: 'u_2bd9e4f1cd03', kind: 'EXPORT', status: 'COMPLETED', requestedAt: days(5), scheduledFor: null, completedAt: days(4), resultFileKey: 'exports/u2.zip', handledById: 'bekzod' },
  { id: 'dsr_3', userId: 'u_0db4f261aa78', kind: 'EXPORT', status: 'IN_PROGRESS', requestedAt: ago(120), scheduledFor: null, completedAt: null, resultFileKey: null, handledById: null },
  { id: 'dsr_4', userId: 'u_55e0bb12aa91', kind: 'DELETE', status: 'CANCELLED', requestedAt: days(10), scheduledFor: null, completedAt: null, resultFileKey: null, handledById: 'security' },
  { id: 'dsr_5', userId: 'u_91ff7a44bb52', kind: 'EXPORT', status: 'FAILED', requestedAt: days(2), scheduledFor: null, completedAt: null, resultFileKey: null, handledById: null },
]

const GRANTS = [
  { id: 'g_1', granteeId: 'u_77c1a930', granteeEmail: 'support@ustoz.uz', permissionKey: 'users:impersonate', reason: 'Break-glass for SUP-2291 gradebook repro.', granterId: 'bekzod', expiresAt: new Date(now + 40 * 60_000).toISOString(), revokedAt: null, createdAt: ago(20) },
  { id: 'g_2', granteeId: 'u_91ff7a44', granteeEmail: 'jamshid.ops@ustoz.uz', permissionKey: 'ops:db_inspect', reason: 'Investigating slow-query incident INC-88.', granterId: 'bekzod', expiresAt: new Date(now + 6 * 3_600_000).toISOString(), revokedAt: null, createdAt: ago(90) },
]

function seed(qc: QueryClient) {
  qc.setQueryData(qk.admin.whoami(), {
    userId: 'u_aa10ff58',
    role: 'SUPERADMIN',
    permissions: [...PERMISSION_KEYS],
    impersonating: null,
  })

  // Overview
  qc.setQueryData(qk.admin.dashboard.overview(), {
    users: { total: 12840, last24h: 38, last7d: 412 },
    activeUsers: { dau: 3120, wau: 6840, mau: 9210 },
    activeClassrooms: 1840,
    aiSpendMtdUsd: 1284.55,
    topFeatures: [],
    errorRate: 0.42,
    p95Ms: 410,
    metricsAsOf: ago(2),
  })
  qc.setQueryData(qk.admin.dashboard.systemHealth(), {
    queues: [],
    deadLetterTotal: 0,
    redis: { usedMemory: '412 MB', usedMemoryPercent: 38 },
    postgres: { connections: 24 },
    aiService: { healthy: true, detail: 'ok' },
    sentry: { recentIssues: 1 },
    checkedAt: ago(1),
  })
  qc.setQueryData(qk.admin.dashboard.trends({ metric: 'signups', range: '30d' }), { metric: 'signups', range: '30d', points: trend(40, 18) })
  qc.setQueryData(qk.admin.dashboard.trends({ metric: 'dau', range: '30d' }), { metric: 'dau', range: '30d', points: trend(3000, 380) })
  qc.setQueryData(qk.admin.dashboard.anomalies(), ANOMALIES)
  qc.setQueryData(qk.admin.audit({ limit: 20 }), { pages: [{ data: AUDIT, pageInfo: { nextCursor: null } }], pageParams: [undefined] })

  // Users
  qc.setQueryData(qk.admin.users({}), { pages: [{ data: USERS, pageInfo: { nextCursor: null } }], pageParams: [undefined] })

  // Audit
  qc.setQueryData(qk.admin.audit({}), { pages: [{ data: AUDIT, pageInfo: { nextCursor: null } }], pageParams: [undefined] })
  qc.setQueryData(qk.admin.auditActions(), [
    { action: 'user.suspend', count: 84 },
    { action: 'user.impersonate', count: 41 },
    { action: 'flags.killswitch', count: 6 },
    { action: 'ops.queue.drain', count: 12 },
  ])

  // Permissions
  qc.setQueryData(qk.admin.permissions.roles(), ROLE_MATRIX)
  qc.setQueryData(qk.admin.permissions.catalog(), CATALOG)
  qc.setQueryData(qk.admin.permissions.grants(), GRANTS)

  // Flags
  qc.setQueryData(qk.admin.flags.list(), FLAGS)

  // AI operations
  qc.setQueryData(qk.admin.ai.costs({ range: '30d', groupBy: 'feature' }), AI_COSTS)
  qc.setQueryData(qk.admin.dashboard.trends({ metric: 'aiCostUsd', range: '30d' }), { metric: 'aiCostUsd', range: '30d', points: trend(38, 14) })
  qc.setQueryData(qk.admin.ai.topUsers({ range: '7d', limit: 25 }), AI_TOP_USERS)
  qc.setQueryData(qk.admin.ai.promptVersions(), {
    available: true,
    versions: { lesson_generate: 'v3', quiz_generate: 'v2', scribe_summary: 'v4', resource_generate: 'v2' },
  })

  // Content moderation (backend placeholders)
  qc.setQueryData(qk.admin.content.reports(), { data: [], note: 'Community reports feed is not wired yet.' })
  qc.setQueryData(qk.admin.content.aiFlags(), { data: [], note: 'AI moderation flags will appear here.' })

  // Ops
  qc.setQueryData(qk.admin.ops.queues(), QUEUES)
  qc.setQueryData(qk.admin.ops.slowQueries(20), SLOW_QUERIES)
  qc.setQueryData(qk.admin.ops.dbConnections(), { total: 24, byState: { active: 6, idle: 16, 'idle in transaction': 2 } })
  qc.setQueryData(qk.admin.ops.cacheStats(), {
    usedMemory: '412 MB',
    usedMemoryBytes: 432_000_000,
    maxMemoryBytes: 1_073_741_824,
    usedMemoryPercent: 38,
    connectedClients: 42,
    keyspaceHits: 982_340,
    keyspaceMisses: 41_200,
    hitRate: 0.96,
  })

  // GDPR
  qc.setQueryData(qk.admin.gdpr(undefined), DSR_REQUESTS)

  // Misc surfaces referenced by the shell / menus
  qc.setQueryData(qk.admin.impersonation.active(), [])
  qc.setQueryData(qk.admin.savedViews('users'), [])
  qc.setQueryData(qk.admin.savedViews('audit'), [])
}

function ViewBody({ view }: { view: string }) {
  switch (view) {
    case 'users':
      return <UsersPageClient />
    case 'audit':
      return <AuditPageClient />
    case 'permissions':
      return <PermissionsPageClient />
    case 'flags':
      return <FlagsPageClient />
    case 'ai':
      return <AiPageClient />
    case 'content':
      return <ContentPageClient />
    case 'queues':
      return <QueuesPageClient />
    case 'db':
      return <DbPageClient />
    case 'cache':
      return <CachePageClient />
    case 'gdpr':
      return <GdprPageClient />
    default:
      return (
        <div className="space-y-6 p-4 sm:p-6">
          <AdminPageHeader
            eyebrow="Overview"
            title="Overview"
            description="A live read on the platform — users, activity, AI spend, and system health."
          />
          <OverviewCards />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <TrendsChart />
            </div>
            <AnomaliesFeed />
          </div>
          <RecentAdminActivity />
        </div>
      )
  }
}

export function PreviewAdminClient({ view }: { view: string }) {
  // Isolated, fully-seeded client: staleTime Infinity + no refetch/retry means
  // the seeded data renders deterministically and nothing ever hits the network.
  const [qc] = useState(() => {
    const client = new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: Infinity,
          gcTime: Infinity,
          retry: false,
          refetchOnMount: false,
          refetchOnWindowFocus: false,
          refetchOnReconnect: false,
        },
      },
    })
    seed(client)
    return client
  })

  return (
    <QueryClientProvider client={qc}>
      <AdminShell>
        <ViewBody view={view} />
      </AdminShell>
    </QueryClientProvider>
  )
}
