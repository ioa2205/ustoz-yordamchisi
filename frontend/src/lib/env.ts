/**
 * Server-side env access. We don't bring zod into the bootstrap path here
 * because Next reads `process.env` lazily per call; a single source-of-truth
 * accessor is enough for Phase 4.
 */
const required = (key: string): string => {
  const value = process.env[key]
  if (!value) {
    throw new Error(`Missing required env var: ${key}`)
  }
  return value
}

export const env = {
  apiBaseUrl: (): string =>
    process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1',
  /** Server-side fetches can address the backend container directly. */
  serverApiBaseUrl: (): string =>
    process.env.BACKEND_INTERNAL_URL ??
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    'http://localhost:3001/api/v1',
  authSecret: (): string => required('AUTH_SECRET'),
  authUrl: (): string => process.env.AUTH_URL ?? 'http://localhost:3000',
  /**
   * Public-facing origin of the marketing site. Used for canonical URLs, the
   * sitemap, OG image absolute URLs, and structured data. No trailing slash.
   */
  siteUrl: (): string =>
    (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
  /** Cloudflare Turnstile site key (public). Empty string disables the widget. */
  turnstileSiteKey: (): string => process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '',
  /** Plausible analytics domain, e.g. "ustozyordamchisi.uz". Empty disables. */
  plausibleDomain: (): string => process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? '',
  /** Exact script URL copied from the Plausible site's installation snippet. */
  plausibleScriptSrc: (): string =>
    process.env.NEXT_PUBLIC_PLAUSIBLE_SCRIPT_SRC ?? 'https://plausible.io/js/script.js',
  /** SHA-384 SRI value for the deployed Plausible script. Empty disables it. */
  plausibleScriptIntegrity: (): string =>
    process.env.NEXT_PUBLIC_PLAUSIBLE_SCRIPT_INTEGRITY ?? '',
}
