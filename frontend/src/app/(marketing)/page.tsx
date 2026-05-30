import type { Metadata } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { ArrowRight } from 'lucide-react'
import { Hero } from '@/components/marketing/Hero'
import { LogoCloud } from '@/components/marketing/LogoCloud'
import { FeatureGrid } from '@/components/marketing/FeatureGrid'
import { Stats } from '@/components/marketing/Stats'
import { Testimonials } from '@/components/marketing/Testimonials'
import { CtaBlock } from '@/components/marketing/CtaBlock'
import { Reveal } from '@/components/marketing/Reveal'
import { buildMarketingMetadata } from '@/lib/marketing/seo'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('home')
}

export default async function HomePage() {
  const t = await getTranslations('marketing')

  return (
    <>
      <Hero />
      <LogoCloud />
      <FeatureGrid />
      <Stats />
      <Testimonials />

      <section className="mx-auto max-w-6xl px-4 pb-2 sm:px-6">
        <Reveal>
          <div className="flex flex-col items-center justify-between gap-6 rounded-2xl border border-border bg-card p-8 text-center sm:flex-row sm:text-left">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                {t('pricingTeaser.title')}
              </h2>
              <p className="mt-2 text-muted-foreground">{t('pricingTeaser.subtitle')}</p>
            </div>
            <Link
              href="/pricing"
              className="inline-flex shrink-0 items-center gap-2 rounded-md border border-border bg-background px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('pricingTeaser.cta')}
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </Reveal>
      </section>

      <CtaBlock
        title={t('cta.title')}
        subtitle={t('cta.subtitle')}
        primaryHref="/register"
        primaryLabel={t('cta.primary')}
        secondaryHref="/contact"
        secondaryLabel={t('cta.secondary')}
      />
    </>
  )
}
