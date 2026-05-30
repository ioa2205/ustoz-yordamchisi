import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { MarketingHeader } from '@/components/marketing/MarketingHeader'
import { MarketingFooter } from '@/components/marketing/MarketingFooter'
import { MarketingAnalytics } from '@/components/marketing/MarketingAnalytics'

/**
 * Marketing shell — deliberately separate from the authenticated `(app)`
 * AppShell. Header + footer + skip link only; no sidebar, no auth gating.
 */
export default async function MarketingLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('marketing')

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-[var(--shadow-panel)] focus:ring-2 focus:ring-ring"
      >
        {t('skipToContent')}
      </a>
      <MarketingHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <MarketingFooter />
      <MarketingAnalytics />
    </div>
  )
}
