import createClient, { type Middleware } from 'openapi-fetch'
import { getSession, signIn, signOut } from 'next-auth/react'
import type { ApiPaths } from '@app/types'
import { env } from '../env'
import { ApiError, toApiError } from './error'
import { getImpersonationToken } from './impersonation-token'
import { loadBrowserSentry } from '../observability/browser-sentry'

const REQUEST_ID_HEADER = 'x-request-id'

type Breadcrumb = {
  requestId: string | undefined
  method: string
  url: string
  status: number
  durationMs: number
}

type TelemetryHook = (crumb: Breadcrumb) => void

/**
 * Lightweight telemetry pump. Sentry SDK is wired up in @app/observability;
 * if it's loaded on the page, we push breadcrumbs through it. Otherwise we
 * no-op — the client must work in tests without Sentry initialized.
 */
const telemetry: TelemetryHook = (crumb) => {
  void loadBrowserSentry()?.then((sentry) =>
    sentry?.addBreadcrumb({
      category: 'fetch',
      type: 'http',
      level: crumb.status >= 500 ? 'error' : crumb.status >= 400 ? 'warning' : 'info',
      data: crumb,
    }),
  )
}

// `getSession()` is a round trip to /api/auth/session, and every request needs
// the bearer: Today starts seven requests at once, and search two per pause in
// typing. So one read is shared for a short while — never past the point where
// Auth.js would rotate the token (REFRESH_SKEW_MS in lib/auth-refresh.ts), and
// dropped on any 401.
const SESSION_REUSE_MS = 30_000
const ROTATE_EARLY_MS = 60_000
let sharedSession: { token: Promise<string | null>; until: number } | null = null

function sessionToken(): Promise<string | null> {
  const now = Date.now()
  if (sharedSession && now < sharedSession.until) return sharedSession.token
  const entry: { token: Promise<string | null>; until: number } = {
    until: now + SESSION_REUSE_MS,
    token: getSession().then(
      (session) => {
        const expiresAt = session?.accessTokenExpiresAt
        if (typeof expiresAt === 'number')
          entry.until = Math.min(entry.until, expiresAt - ROTATE_EARLY_MS)
        // Nothing to share when signed out or mid-failure: ask again next time.
        if (!session?.accessToken || session.error) entry.until = 0
        if (session?.error === 'RefreshUnavailable') {
          throw new ApiError({
            status: 503,
            code: 'SERVICE_UNAVAILABLE',
            message: 'Service is waking up. Please retry shortly.',
          })
        }
        return session?.accessToken ?? null
      },
      () => {
        entry.until = 0
        throw new ApiError({
          status: 503,
          code: 'SERVICE_UNAVAILABLE',
          message: 'Session service is temporarily unavailable.',
        })
      },
    ),
  }
  sharedSession = entry
  return entry.token
}

const authMiddleware: Middleware = {
  async onRequest({ request }) {
    // RSC has no `getSession`; the caller passes a session-bound bearer via
    // `headers` directly. Detect by typeof window.
    if (typeof window !== 'undefined' && !request.headers.has('authorization')) {
      // While impersonating, every request acts as the target user. The admin's
      // own token stays in the Auth.js cookie and is restored when impersonation
      // ends (the in-memory override is cleared).
      const impersonation = getImpersonationToken()
      if (impersonation) {
        request.headers.set('authorization', `Bearer ${impersonation}`)
      } else {
        const token = await sessionToken()
        if (token) {
          request.headers.set('authorization', `Bearer ${token}`)
        }
      }
    }
    return request
  },
}

type RefreshOutcome = 'refreshed' | 'rejected' | 'unavailable'
let refreshInFlight: Promise<RefreshOutcome> | null = null

async function refreshSessionOnce(): Promise<RefreshOutcome> {
  if (typeof window === 'undefined') return 'unavailable'
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        // Auth.js refreshes the encrypted JWT cookie when we touch /api/auth/session.
        // The credentials provider's `jwt` callback also handles backend refresh;
        // calling getSession() with `refetch` is how next-auth/react does it.
        const session = await getSession()
        if (session?.error === 'RefreshUnavailable') return 'unavailable'
        return session?.accessToken && !session.error ? 'refreshed' : 'rejected'
      } catch {
        return 'unavailable'
      } finally {
        // Reset so a second 401 can attempt again later — the *current*
        // request will not retry twice (see logic below).
        setTimeout(() => {
          refreshInFlight = null
        }, 0)
      }
    })()
  }
  return refreshInFlight
}

const refreshMiddleware: Middleware = {
  async onResponse({ request, response }) {
    if (response.status !== 401) return response
    // Whatever token was shared, the server just refused it.
    sharedSession = null
    if (request.headers.get('x-skip-refresh') === '1') return response

    const ok = await refreshSessionOnce()
    if (ok === 'unavailable') {
      return new Response(
        JSON.stringify({
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Service is waking up. Please retry shortly.',
          },
        }),
        {
          status: 503,
          headers: { 'content-type': 'application/json', 'retry-after': '3' },
        },
      )
    }
    if (ok === 'rejected') {
      if (typeof window !== 'undefined') {
        await signOut({ redirect: false })
        signIn(undefined, { callbackUrl: window.location.pathname })
      }
      return response
    }

    const session = await getSession()
    if (!session?.accessToken) return response

    const retry = new Request(request, {
      headers: new Headers(request.headers),
    })
    retry.headers.set('authorization', `Bearer ${session.accessToken}`)
    retry.headers.set('x-skip-refresh', '1')
    return fetch(retry)
  },
}

const telemetryMiddleware: Middleware = {
  async onRequest({ request }) {
    ;(request as unknown as { __start?: number }).__start = performance.now()
    return request
  },
  async onResponse({ request, response }) {
    const start = (request as unknown as { __start?: number }).__start
    const requestId = response.headers.get(REQUEST_ID_HEADER)
    const crumb: Breadcrumb = {
      requestId: requestId ?? undefined,
      method: request.method,
      url: request.url,
      status: response.status,
      durationMs: start ? Math.round(performance.now() - start) : 0,
    }
    telemetry(crumb)
    return response
  },
}

const errorNormalizingMiddleware: Middleware = {
  async onResponse({ response }) {
    if (response.ok || response.status === 401) return response
    // Read once, then return a new Response so downstream consumers can
    // still parse. openapi-fetch awaits `.json()` after our middleware.
    let body: unknown = null
    try {
      const text = await response.clone().text()
      body = text ? JSON.parse(text) : null
    } catch {
      body = null
    }
    const requestId = response.headers.get(REQUEST_ID_HEADER)
    const apiErr = toApiError(response.status, body, requestId ? { requestId } : undefined)
    // Attach the parsed error to the response so callers can grab it from
    // openapi-fetch's `{ error }` channel. We don't throw here because some
    // call sites prefer to inspect `error` directly.
    ;(response as unknown as { __apiError?: unknown }).__apiError = apiErr
    return response
  },
}

const baseUrl = typeof window === 'undefined' ? env.serverApiBaseUrl() : env.apiBaseUrl()

const rawClient = createClient<ApiPaths>({
  baseUrl,
  // openapi-fetch defaults to `credentials: 'same-origin'`; we use Bearer
  // tokens via header instead, so cookies are not needed cross-origin.
  credentials: 'omit',
})

rawClient.use(authMiddleware, refreshMiddleware, telemetryMiddleware, errorNormalizingMiddleware)

export const api = rawClient

/**
 * Convenience: throw on error. Most hook call sites want this behavior so
 * TanStack Query's `onError` can fire. The raw `api.GET(...)` is still
 * available for server components / streaming routes that want to inspect
 * the `{ data, error }` channel directly.
 */
export async function call<T>(
  promise: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await promise
  if (error || !response.ok) {
    const attached = (response as unknown as { __apiError?: unknown }).__apiError
    if (attached) throw attached
    throw toApiError(response.status, error)
  }
  return data as T
}
