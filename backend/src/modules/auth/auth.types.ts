import type { Role } from '@prisma/client'

export interface AccessTokenClaims {
  sub: string // userId
  role: Role
  sid: string // sessionId
  email: string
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
