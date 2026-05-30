import createClient, { type Middleware } from 'openapi-fetch'
import { getSession, signIn, signOut } from 'next-auth/react'
import type { ApiPaths } from '@app/types'
import { env } from '../env'
import { toApiError } from './error'
import { getImpersonationToken } from './impersonation-token'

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
  if (typeof window === 'undefined') return
  const sentry = (window as unknown as { Sentry?: { addBreadcrumb: (b: unknown) => void } }).Sentry
  if (!sentry?.addBreadcrumb) return
  sentry.addBreadcrumb({
    category: 'fetch',
    type: 'http',
    level: crumb.status >= 500 ? 'error' : crumb.status >= 400 ? 'warning' : 'info',
    data: crumb,
  })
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
        const session = await getSession()
        if (session?.accessToken) {
          request.headers.set('authorization', `Bearer ${session.accessToken}`)
        }
      }
    }
    return request
  },
}

let refreshInFlight: Promise<boolean> | null = null

async function refreshSessionOnce(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        // Auth.js refreshes the encrypted JWT cookie when we touch /api/auth/session.
        // The credentials provider's `jwt` callback also handles backend refresh;
        // calling getSession() with `refetch` is how next-auth/react does it.
        const session = await getSession()
        return Boolean(session?.accessToken && !session.error)
      } catch {
        return false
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
    if (request.headers.get('x-skip-refresh') === '1') return response

    const ok = await refreshSessionOnce()
    if (!ok) {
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
    const apiErr = toApiError(
      response.status,
      body,
      requestId ? { requestId } : undefined,
    )
    // Attach the parsed error to the response so callers can grab it from
    // openapi-fetch's `{ error }` channel. We don't throw here because some
    // call sites prefer to inspect `error` directly.
    ;(response as unknown as { __apiError?: unknown }).__apiError = apiErr
    return response
  },
}

const baseUrl = (typeof window === 'undefined'
  ? env.serverApiBaseUrl()
  : env.apiBaseUrl())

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
export async function call<T>(promise: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await promise
  if (error || !response.ok) {
    const attached = (response as unknown as { __apiError?: unknown }).__apiError
    if (attached) throw attached
    throw toApiError(response.status, error)
  }
  return data as T
}
