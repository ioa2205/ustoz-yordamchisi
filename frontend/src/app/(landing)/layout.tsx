import '@/styles/landing.css'
import '@/styles/landing-pages.css'
import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { ClientMessages } from '@/components/i18n/ClientMessages'
import { MarketingAnalytics } from '@/components/marketing/MarketingAnalytics'
import { LandingHeader } from '@/components/landing/LandingHeader'
import { LandingFooter } from '@/components/landing/LandingFooter'

/**
 * Shell for the home page ("Yorug‘" / light: real product objects on a shaded
 * wall lit by window light, one typeface, no borders). Type is Onest, loaded by
 * the root layout. `.lp` scopes every rule in `styles/landing.css`, so the app,
 * the admin console and the other public pages are untouched.
 */
export default async function LandingLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('site')
  return (
    <ClientMessages>
      <div className="lp">
        <a href="#main" className="lp-skip">
          {t('skipToContent')}
        </a>
        <LandingHeader />
        <main id="main" tabIndex={-1} className="lp-main">
          {children}
        </main>
        <LandingFooter />
        <MarketingAnalytics />
        <noscript>
          <style>{`.lp [data-play] *{animation:none!important}`}</style>
        </noscript>
      </div>
    </ClientMessages>
  )
}
