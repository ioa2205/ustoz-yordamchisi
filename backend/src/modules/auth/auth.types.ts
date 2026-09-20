import type { Role } from '@prisma/client'

export interface AccessTokenClaims {
  sub: string // userId
  role: Role
  sid: string // sessionId
  email: string
  // `| undefined` is explicit because the project compiles with
  // `exactOptionalPropertyTypes`: these are built from nullable DB columns and
  // are assigned `undefined` when the user has no school/region.
  schoolId?: string | undefined // Phase 2: user's school (for RLS scope)
  regionId?: string | undefined // Phase 2: user's region (for RLS scope)
  impersonator?: string
  impSessionId?: string
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

export interface AuthResultUser {
  id: string
  email: string
  emailVerifiedAt: string | null
  phoneE164: string | null
  phoneVerifiedAt: string | null
  role: Role
  status: string
  authProvider: string
  fullName: string
  avatarUrl: string | null
  createdAt: string
  lastLoginAt: string | null
}
