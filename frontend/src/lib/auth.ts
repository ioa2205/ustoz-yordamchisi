import NextAuth, { type DefaultSession } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { ApiError } from './api/error'
import { login as backendLogin } from '@/features/auth/api'

// Augment the Session shape so call sites get strongly-typed claims. We avoid
// augmenting `next-auth/jwt` here because @auth/core's JWT module is not
// directly hoisted under pnpm; we use a local interface and narrow with a cast
// inside the jwt callback instead.
declare module 'next-auth' {
  interface Session {
    accessToken?: string
    accessTokenExpiresAt?: number
    error?: 'RefreshFailed'
    user: {
      id: string
      role: string
      fullName: string
    } & DefaultSession['user']
  }
}

interface AppJWT {
  accessToken?: string
  accessTokenExpiresAt?: number
  userId?: string
  role?: string
  fullName?: string
  error?: 'RefreshFailed'
  [key: string]: unknown
}

const authSecret = process.env.AUTH_SECRET?.trim() || 'dev-only-auth-secret-change-me'

export const { auth, handlers, signIn, signOut } = NextAuth({
  secret: authSecret,
  // We persist the bearer token issued by the NestJS backend inside the
  // encrypted Auth.js JWT cookie. The token never reaches localStorage.
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
  },
  providers: [
    Credentials({
      id: 'credentials',
      name: 'Email + password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      authorize: async (raw) => {
        const email = typeof raw?.email === 'string' ? raw.email : ''
        const password = typeof raw?.password === 'string' ? raw.password : ''
        if (!email || !password) return null
        try {
          const result = await backendLogin(email, password)
          return {
            id: result.user.id,
            email: result.user.email,
            name: result.user.fullName,
            accessToken: result.accessToken,
            accessTokenExpiresAt: Date.now() + result.expiresIn * 1000,
            role: result.user.role,
            fullName: result.user.fullName,
          } as never
        } catch (err) {
          if (err instanceof ApiError) {
            // Returning null surfaces a generic CredentialsSignin error; the
            // backend's rate limiter handles brute-force.
            return null
          }
          throw err
        }
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      const t = token as AppJWT
      if (user) {
        const u = user as unknown as {
          accessToken: string
          accessTokenExpiresAt: number
          role: string
          fullName: string
          id: string
        }
        t.accessToken = u.accessToken
        t.accessTokenExpiresAt = u.accessTokenExpiresAt
        t.userId = u.id
        t.role = u.role
        t.fullName = u.fullName
      }
      if (
        typeof t.accessTokenExpiresAt === 'number' &&
        Date.now() >= t.accessTokenExpiresAt
      ) {
        t.error = 'RefreshFailed'
      }
      return t
    },
    session: async ({ session, token }) => {
      const t = token as AppJWT
      if (t.accessToken) session.accessToken = t.accessToken
      if (typeof t.accessTokenExpiresAt === 'number') {
        session.accessTokenExpiresAt = t.accessTokenExpiresAt
      }
      if (t.error) session.error = t.error
      if (t.userId) session.user.id = t.userId
      if (t.role) session.user.role = t.role
      if (t.fullName) session.user.fullName = t.fullName
      return session
    },
  },
})
