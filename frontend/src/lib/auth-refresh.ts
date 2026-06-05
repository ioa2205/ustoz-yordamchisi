import { env } from './env'

/**
 * Access-token refresh for the NextAuth `jwt` callback.
 *
 * The backend issues a short-lived access token (15 min) plus a rotating
 * refresh token. The refresh token is one-time-use: presenting an
 * already-rotated token is treated as theft and burns the whole session family
 * (`REFRESH_TOKEN_REUSED`). NextAuth's `jwt` callback can run concurrently
 * across requests in the same server process, so two in-flight requests that
 * both try to rotate the same token would destroy the session. The in-flight
 * map below guarantees exactly one rotation per presented token; all concurrent
 * callers share its result.
 *
 * Failure is non-fatal by contract: callers fall back to setting
 * `error: 'RefreshFailed'`, which is the pre-existing "force re-login" path — so
 * a refresh problem can never be worse than the previous behaviour.
 */
export interface RefreshResult {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

/** Rotate ~1 min before expiry so an in-flight request never races the boundary. */
const REFRESH_SKEW_MS = 60_000

/** True once the access token is within the skew window of (or past) expiry. */
export function needsRefresh(expiresAt: number | undefined, now: number): boolean {
  return typeof expiresAt === 'number' && now >= expiresAt - REFRESH_SKEW_MS
}

const inflight = new Map<string, Promise<RefreshResult>>()

/**
 * Rotate the access token using the backend's mobile refresh endpoint (which
 * takes the token in the body, unlike the cookie+CSRF web endpoint). Concurrent
 * calls with the same `refreshToken` are deduped to a single HTTP rotation.
 * Throws on any non-2xx / network error.
 */
export async function refreshAccessToken(refreshToken: string): Promise<RefreshResult> {
  const existing = inflight.get(refreshToken)
  if (existing) return existing

  const p = (async (): Promise<RefreshResult> => {
    const res = await fetch(`${env.serverApiBaseUrl()}/auth/mobile/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-client': 'mobile' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    })
    if (!res.ok) throw new Error(`refresh_failed_${res.status}`)
    const data = (await res.json()) as RefreshResult
    if (!data.accessToken || !data.refreshToken) {
      throw new Error('refresh_failed_malformed')
    }
    return {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      expiresIn: data.expiresIn,
    }
  })()

  inflight.set(refreshToken, p)
  try {
    return await p
  } finally {
    inflight.delete(refreshToken)
  }
}
