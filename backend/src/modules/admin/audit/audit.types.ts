/** A single audit row as returned by the admin audit API. */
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

export interface AdminAuditSearchResult {
  data: AdminAuditEntry[]
  pageInfo: { nextCursor: string | null }
}

export interface AdminAuditActionCount {
  action: string
  count: number
}
