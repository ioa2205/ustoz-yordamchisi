import type { Role } from '@prisma/client'

/** Shape populated by `JwtStrategy.validate` onto `req.user`. */
export interface AuthUser {
  userId: string
  email: string
  role: Role
  sessionId: string
  /** Set only when an admin is acting through an `ImpersonationSession`. */
  impersonator?: string
  impersonationSessionId?: string
}
