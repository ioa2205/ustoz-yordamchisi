import Script from 'next/script'
import { headers } from 'next/headers'
import { env } from '@/lib/env'

/**
 * Plausible analytics — privacy-respecting, no cookies. Rendered only from the
 * marketing layout, so it never loads on the authenticated app (a v1 rule).
 * Disabled unless NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set.
 *
 * CSP note: the marketing Content-Security-Policy must allow `plausible.io`
 * (script-src + connect-src) and nothing else. Phase 21 finalizes CSP headers.
 */
export async function MarketingAnalytics() {
  const domain = env.plausibleDomain()
  const src = env.plausibleScriptSrc()
  const integrity = env.plausibleScriptIntegrity()
  if (!domain || !integrity) return null
  const nonce = (await headers()).get('x-nonce') ?? undefined

  return (
    <Script
      defer
      data-domain={domain}
      integrity={integrity}
      crossOrigin="anonymous"
      nonce={nonce}
      src={src}
      strategy="afterInteractive"
    />
  )
}
