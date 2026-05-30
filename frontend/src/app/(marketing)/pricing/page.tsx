import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { ChevronDown, Info } from 'lucide-react'
import { Reveal } from '@/components/marketing/Reveal'
import { PricingTable } from '@/components/marketing/PricingTable'
import { CtaBlock } from '@/components/marketing/CtaBlock'
import { PRICING_FAQ_KEYS } from '@/components/marketing/config'
import { buildMarketingMetadata } from '@/lib/marketing/seo'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('pricing')
}

export default async function PricingPage() {
  const t = await getTranslations('marketing')

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {t('pricingPage.title')}
          </h1>
          <p className="mt-5 text-lg text-muted-foreground">{t('pricingPage.subtitle')}</p>
        </Reveal>

        <Reveal className="mx-auto mt-6 max-w-2xl">
          <p className="flex items-start gap-2 rounded-lg border border-info/30 bg-info/5 px-4 py-3 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
            {t('pricingPage.billingNote')}
          </p>
        </Reveal>

        <div className="mt-14">
          <PricingTable />
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-12 sm:px-6">
        <Reveal>
          <h2 className="text-center text-2xl font-semibold tracking-tight text-foreground">
            {t('pricingPage.faqTitle')}
          </h2>
          <div className="mt-8 divide-y divide-border rounded-2xl border border-border bg-card">
            {PRICING_FAQ_KEYS.map((key) => (
              <details key={key} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-foreground">
                  {t(`pricingPage.faq.${key}.q`)}
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="mt-3 text-sm text-muted-foreground">{t(`pricingPage.faq.${key}.a`)}</p>
              </details>
            ))}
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
