/**
 * Sentry PII scrubbers, shared by the client/server/edge configs.
 *
 * The API client (`lib/api/client.ts`) pushes a breadcrumb per request whose
 * `url` includes the query string — e.g. `/students?q=<typed name>` or
 * `/admin/users?q=...`. Those query strings can carry student names/emails and
 * admin search intent. We strip query strings from every captured URL and drop
 * auth/cookie headers before anything leaves the browser, so error reports can't
 * exfiltrate that data.
 *
 * The functions are generic (`<T>(x: T): T`) so they slot directly into Sentry's
 * `beforeBreadcrumb` / `beforeSend` callbacks without depending on the SDK's
 * types — which also keeps them unit-testable on plain objects in jsdom.
 */

/** Drop the query string and fragment from a URL, keeping scheme/host/path. */
export function redactUrl(url: unknown): unknown {
  if (typeof url !== 'string' || url === '') return url
  return url.split(/[?#]/, 1)[0]
}

const SENSITIVE_HEADERS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'x-impersonation-token',
])

function scrubHeaders(headers: unknown): unknown {
  if (!headers || typeof headers !== 'object') return headers
  const out: Record<string, unknown> = { ...(headers as Record<string, unknown>) }
  for (const key of Object.keys(out)) {
    if (SENSITIVE_HEADERS.has(key.toLowerCase())) delete out[key]
  }
  return out
}

type LooseBreadcrumb = { data?: Record<string, unknown> | null }

/** Scrub a single breadcrumb: redact any `url` field and drop sensitive headers. */
export function scrubBreadcrumb<T>(breadcrumb: T): T {
  const b = breadcrumb as unknown as LooseBreadcrumb
  if (b.data && typeof b.data === 'object') {
    if ('url' in b.data) b.data.url = redactUrl(b.data.url)
    if ('headers' in b.data) b.data.headers = scrubHeaders(b.data.headers)
  }
  return breadcrumb
}

type LooseRequest = {
  url?: unknown
  query_string?: unknown
  headers?: unknown
  cookies?: unknown
}
type LooseEvent = { request?: LooseRequest | null; breadcrumbs?: unknown }

/** Scrub a Sentry event before send: redact request URL/query, drop headers/cookies. */
export function scrubEvent<T>(event: T): T {
  const e = event as unknown as LooseEvent
  if (e.request && typeof e.request === 'object') {
    if ('url' in e.request) e.request.url = redactUrl(e.request.url)
    delete e.request.query_string
    delete e.request.cookies
    e.request.headers = scrubHeaders(e.request.headers)
  }
  if (Array.isArray(e.breadcrumbs)) {
    e.breadcrumbs = e.breadcrumbs.map((b) => scrubBreadcrumb(b))
  }
  return event
}
