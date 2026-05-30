import type { DSRKind, DSRStatus } from '@prisma/client'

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
