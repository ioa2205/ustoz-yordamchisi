import type { Role } from '@prisma/client'

/** Response shape for `GET /admin/whoami`. */
export interface AdminWhoamiResponse {
  /** The real admin's user id (the impersonator when impersonating). */
  userId: string
  role: Role
  /** Effective permission keys: role permissions ∪ active grants. */
  permissions: string[]
  impersonating: {
    targetUserId: string
    impersonationSessionId: string | null
  } | null
}
