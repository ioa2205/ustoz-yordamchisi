import type { Role } from '@prisma/client'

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
