import '@/styles/site.css'
import '@/styles/marketing-day.css'
import type { ReactNode } from 'react'
import { Ysabeau_Infant, Ysabeau_SC, Marck_Script } from 'next/font/google'
import { getTranslations } from 'next-intl/server'
import { SiteHeader } from '@/components/site/SiteHeader'
import { SiteFooter } from '@/components/site/SiteFooter'
import { PageTransition } from '@/components/site/PageTransition'
import { MarketingAnalytics } from '@/components/marketing/MarketingAnalytics'
import { DaySky } from '@/components/site/day/DaySky'
import { DayRail } from '@/components/site/day/DayRail'

const ysabeau = Ysabeau_Infant({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  style: ['normal', 'italic'],
  variable: '--font-ysabeau',
  display: 'swap',
})
const ysabeauSc = Ysabeau_SC({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  variable: '--font-ysabeau-sc',
  display: 'swap',
})
const marck = Marck_Script({
  subsets: ['latin', 'cyrillic'],
  weight: '400',
  variable: '--font-marck',
  display: 'swap',
  preload: false,
})

/**
 * Shell for every public page. `.uy` scopes the marketing design system, so the
 * authenticated app and the admin console are untouched by anything in
 * `styles/site.css`.
 */
export default async function MarketingLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('site')

  return (
    <div className={['uy uyd uy-shell', ysabeau.variable, ysabeauSc.variable, marck.variable].join(' ')}>
      <DaySky />
      <a href="#main" className="uy-skip">
        {t('skipToContent')}
      </a>
      <SiteHeader />
      <DayRail />
      <main id="main" tabIndex={-1} className="uy-main">
        <PageTransition>{children}</PageTransition>
      </main>
      <SiteFooter />
      <MarketingAnalytics />
    </div>
  )
}
