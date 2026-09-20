import '@/styles/site.css'
import '@/styles/marketing-aside.css'
import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { SiteHeader } from '@/components/site/SiteHeader'
import { SiteFooter } from '@/components/site/SiteFooter'
import { PageTransition } from '@/components/site/PageTransition'
import { MarketingAnalytics } from '@/components/marketing/MarketingAnalytics'

/**
 * Shell for every public page. `.uy` scopes the marketing design system, so the
 * authenticated app and the admin console are untouched by anything in
 * `styles/site.css`.
 */
export default async function MarketingLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('site')

  return (
    <div className="uy uy-marketing uy-shell">
      <a href="#main" className="uy-skip">
        {t('skipToContent')}
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="uy-main">
        <PageTransition>{children}</PageTransition>
      </main>
      <SiteFooter />
      <MarketingAnalytics />
    </div>
  )
}
