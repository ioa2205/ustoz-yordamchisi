import type { Role, UserStatus } from '@prisma/client'

/** A row in the `GET /admin/users` list. */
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

export interface AdminUserListResult {
  data: AdminUserListItem[]
  pageInfo: { nextCursor: string | null }
}

/** A live/historical session in the admin session inspector. */
export interface AdminSessionInfo {
  id: string
  userAgent: string | null
  ipAddress: string | null
  createdAt: string
  lastSeenAt: string
  revokedAt: string | null
  live: boolean
}

/** Full profile for `GET /admin/users/:id`. */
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

/** One entry in the merged user activity timeline. */
export interface AdminUserTimelineEntry {
  id: string
  kind: 'session' | 'ai_call' | 'content' | 'audit'
  at: string
  summary: string
  refUrl: string | null
}

export interface AdminUserTimelineResult {
  data: AdminUserTimelineEntry[]
  pageInfo: { nextCursor: string | null }
}

/** Result of a bulk user action. */
export interface AdminBulkResult {
  mode: 'inline' | 'queued'
  action: 'suspend' | 'unsuspend' | 'force_logout'
  count: number
  jobId?: string
  results?: Array<{ id: string; ok: boolean; error?: string }>
}
