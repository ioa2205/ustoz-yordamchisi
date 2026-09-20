import type { Role } from '@prisma/client'

/** Shape populated by `JwtStrategy.validate` onto `req.user`. */
export interface AuthUser {
  userId: string
  email: string
  role: Role
  sessionId: string
  /**
   * Phase 2: the user's school (teachers, students, school admins).
   * Explicit `| undefined` for `exactOptionalPropertyTypes` — the source
   * column is nullable.
   */
  schoolId?: string | undefined
  /** Phase 2: the user's governed region (region admins). */
  regionId?: string | undefined
  /** Set only when an admin is acting through an `ImpersonationSession`. */
  impersonator?: string
  impersonationSessionId?: string
}

