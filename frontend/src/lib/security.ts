const PLAUSIBLE_ORIGIN = 'https://plausible.io'
const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com'

export function buildContentSecurityPolicy(nonce: string): string {
  const isDevelopment = process.env.NODE_ENV === 'development'
  const directives = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ''} ${PLAUSIBLE_ORIGIN} ${TURNSTILE_ORIGIN}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `connect-src ${sources([
      "'self'",
      process.env.NEXT_PUBLIC_API_BASE_URL,
      process.env.NEXT_PUBLIC_SOCKET_URL,
      // Socket.IO upgrades to a websocket; CSP matches schemes exactly, so the
      // http(s) socket origin above does NOT authorize the ws(s):// handshake.
      // Without this the transport silently degrades to long-polling and the
      // console fills with CSP violations — in dev and prod alike.
      wsOrigin(process.env.NEXT_PUBLIC_SOCKET_URL),
      PLAUSIBLE_ORIGIN,
      TURNSTILE_ORIGIN,
      sentryOrigin(),
    ])}`,
    `frame-src ${TURNSTILE_ORIGIN}`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `object-src 'none'`,
    ...(process.env.NODE_ENV === 'production' ? ['upgrade-insecure-requests'] : []),
  ]
  return directives.join('; ')
}

export function securityHeaderName(): string {
  return process.env.CSP_REPORT_ONLY === 'true'
    ? 'Content-Security-Policy-Report-Only'
    : 'Content-Security-Policy'
}

function sources(values: Array<string | undefined>): string {
  return [...new Set(values.filter((value): value is string => Boolean(value)))].join(' ')
}

/** Map an http(s) origin to its ws(s) equivalent so CSP authorizes the socket upgrade. */
function wsOrigin(httpUrl: string | undefined): string | undefined {
  if (!httpUrl) return undefined
  try {
    const url = new URL(httpUrl)
    return `${url.protocol === 'https:' ? 'wss:' : 'ws:'}//${url.host}`
  } catch {
    return undefined
  }
}

function sentryOrigin(): string | undefined {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
  if (!dsn) return undefined
  try {
    return new URL(dsn).origin
  } catch {
    return undefined
  }
}
