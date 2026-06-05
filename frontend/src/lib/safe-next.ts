/**
 * Sanitize a post-auth `next`/redirect target.
 *
 * The login flow reads `?next=` straight from the query string and hands it to
 * `router.push()`. Without validation an attacker can craft
 * `…/login?next=https://evil.com` (or the protocol-relative `//evil.com`, or
 * `/\evil.com`) and bounce a freshly-authenticated victim to a look-alike origin
 * — a classic post-login open redirect used for phishing.
 *
 * We only allow same-origin *path* redirects: the value must begin with a single
 * `/` that is NOT followed by another `/` or a backslash (which browsers treat as
 * a scheme-relative authority). Anything else falls back to `/dashboard`.
 */
export function safeNext(
  raw: string | null | undefined,
  fallback = '/dashboard',
): string {
  if (!raw) return fallback
  // Must be a root-relative path: starts with "/", but not "//" or "/\".
  if (!/^\/(?![/\\])/.test(raw)) return fallback
  // Reject any whitespace or control characters that could smuggle a second URL.
  if (/\s/.test(raw)) return fallback
  return raw
}
