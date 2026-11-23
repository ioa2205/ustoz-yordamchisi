import NextAuth, { type DefaultSession } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import Google from 'next-auth/providers/google'
import { ApiError } from './api/error'
import { env } from './env'
import { login as backendLogin, phoneComplete } from '@/features/auth/api'
import { needsRefresh, refreshAccessToken, RefreshRejectedError } from './auth-refresh'

/**
 * Exchange a Google ID token (obtained by Auth.js's Google provider) for a
 * backend session. Runs server-side inside the `jwt` callback, so it hits the
 * backend directly rather than through the browser-oriented typed client.
 */
async function exchangeGoogleIdToken(idToken: string): Promise<{
  user: { id: string; role: string; fullName: string }
  accessToken: string
  refreshToken: string
  expiresIn: number
}> {
  const res = await fetch(`${env.serverApiBaseUrl()}/auth/google/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idToken }),
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(`google_token_exchange_failed_${res.status}`)
  }
  return res.json() as Promise<{
    user: { id: string; role: string; fullName: string }
    accessToken: string
    refreshToken: string
    expiresIn: number
  }>
}

// Augment the Session shape so call sites get strongly-typed claims. We avoid
// augmenting `next-auth/jwt` here because @auth/core's JWT module is not
// directly hoisted under pnpm; we use a local interface and narrow with a cast
// inside the jwt callback instead.
declare module 'next-auth' {
  interface Session {
    accessToken?: string
    accessTokenExpiresAt?: number
    error?: 'RefreshFailed' | 'RefreshUnavailable'
    user: {
      id: string
      role: string
      fullName: string
    } & DefaultSession['user']
  }
}

interface AppJWT {
  accessToken?: string
  refreshToken?: string
  accessTokenExpiresAt?: number
  userId?: string
  role?: string
  fullName?: string
  error?: 'RefreshFailed' | 'RefreshUnavailable'
  [key: string]: unknown
}

// A real AUTH_SECRET is mandatory in production: it signs/encrypts the JWT
// session cookie that carries the backend bearer. Falling back to a hardcoded
// dev secret in production would let anyone forge a session. We still allow the
// fallback during local dev and the `next build` phase (where the secret may be
// injected only at runtime), so the build never breaks on a missing var.
const rawAuthSecret = process.env.AUTH_SECRET?.trim()
if (
  process.env.NODE_ENV === 'production' &&
  process.env.NEXT_PHASE !== 'phase-production-build' &&
  !rawAuthSecret
) {
  throw new Error(
    'AUTH_SECRET is required in production. Refusing to start with the insecure dev fallback.',
  )
}
const authSecret = rawAuthSecret || 'dev-only-auth-secret-change-me'

export const { auth, handlers, signIn, signOut } = NextAuth({
  secret: authSecret,
  useSecureCookies: process.env.NODE_ENV === 'production',
  // We persist the bearer token issued by the NestJS backend inside the
  // encrypted Auth.js JWT cookie. The token never reaches localStorage.
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
    // Send auth errors (e.g. a Google sign-in that conflicts with an existing
    // password account) back to the login page with a readable message, rather
    // than Auth.js's bare "Server error / Configuration" card.
    error: '/login',
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
      // We only need an identity assertion; the backend issues the real session.
      authorization: { params: { scope: 'openid email profile', prompt: 'select_account' } },
    }),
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
            refreshToken: result.refreshToken,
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
    Credentials({
      id: 'phone',
      name: 'Phone + code',
      credentials: {
        phoneE164: { label: 'Phone', type: 'tel' },
        code: { label: 'Code', type: 'text' },
        fullName: { label: 'Full name', type: 'text' },
      },
      authorize: async (raw) => {
        const phoneE164 = typeof raw?.phoneE164 === 'string' ? raw.phoneE164 : ''
        const code = typeof raw?.code === 'string' ? raw.code : ''
        const fullName =
          typeof raw?.fullName === 'string' && raw.fullName.trim() ? raw.fullName.trim() : undefined
        if (!phoneE164 || !code) return null
        try {
          const result = await phoneComplete({
            phoneE164,
            code,
            ...(fullName ? { fullName } : {}),
          })
          return {
            id: result.user.id,
            email: result.user.email,
            name: result.user.fullName,
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
            accessTokenExpiresAt: Date.now() + result.expiresIn * 1000,
            role: result.user.role,
            fullName: result.user.fullName,
          } as never
        } catch (err) {
          // Includes PHONE_REGISTRATION_REQUIRED (unknown phone with no name):
          // the form decides whether to collect a name and retry.
          if (err instanceof ApiError) return null
          throw err
        }
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user, account }) => {
      const t = token as AppJWT
      // Google: Auth.js completed the OAuth dance; `account.id_token` is present
      // only on the initial sign-in. Exchange it for a backend session. A throw
      // here aborts sign-in cleanly (e.g. backend EMAIL_CONFLICT) instead of
      // minting a half-authenticated session.
      if (account?.provider === 'google') {
        const idToken = account.id_token
        if (typeof idToken === 'string' && idToken) {
          const result = await exchangeGoogleIdToken(idToken)
          t.accessToken = result.accessToken
          t.refreshToken = result.refreshToken
          t.accessTokenExpiresAt = Date.now() + result.expiresIn * 1000
          t.userId = result.user.id
          t.role = result.user.role
          t.fullName = result.user.fullName
        }
      } else if (user) {
        const u = user as unknown as {
          accessToken: string
          refreshToken: string
          accessTokenExpiresAt: number
          role: string
          fullName: string
          id: string
        }
        t.accessToken = u.accessToken
        t.refreshToken = u.refreshToken
        t.accessTokenExpiresAt = u.accessTokenExpiresAt
        t.userId = u.id
        t.role = u.role
        t.fullName = u.fullName
      }
      // Rotate the access token before it expires so an active session is never
      // force-logged-out at the 15-minute mark. Refresh is deduped and any
      // failure degrades to the prior "force re-login" behaviour (no worse).
      if (t.refreshToken && needsRefresh(t.accessTokenExpiresAt, Date.now())) {
        try {
          const refreshed = await refreshAccessToken(t.refreshToken)
          t.accessToken = refreshed.accessToken
          t.refreshToken = refreshed.refreshToken
          t.accessTokenExpiresAt = Date.now() + refreshed.expiresIn * 1000
          delete t.error
        } catch (error) {
          // A cold database/edge is not an invalid session. Keep the encrypted
          // cookie and refresh token so a later return can recover.
          t.error = error instanceof RefreshRejectedError ? 'RefreshFailed' : 'RefreshUnavailable'
        }
      } else if (
        !t.refreshToken &&
        typeof t.accessTokenExpiresAt === 'number' &&
        Date.now() >= t.accessTokenExpiresAt
      ) {
        // Legacy session with no stored refresh token → expire as before.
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
