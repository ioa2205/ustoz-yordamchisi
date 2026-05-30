import Script from 'next/script'
import { env } from '@/lib/env'

/**
 * Plausible analytics — privacy-respecting, no cookies. Rendered only from the
 * marketing layout, so it never loads on the authenticated app (a v1 rule).
 * Disabled unless NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set.
 *
 * CSP note: the marketing Content-Security-Policy must allow `plausible.io`
 * (script-src + connect-src) and nothing else. Phase 21 finalizes CSP headers.
 */
export function MarketingAnalytics() {
  const domain = env.plausibleDomain()
  if (!domain) return null

  return (
    <Script
      defer
      data-domain={domain}
      src="https://plausible.io/js/script.js"
      strategy="afterInteractive"
    />
  )
}
