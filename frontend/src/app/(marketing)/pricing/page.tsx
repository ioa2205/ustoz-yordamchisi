import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Info } from 'lucide-react'
import { Atmosphere } from '@/components/marketing/Atmosphere'
import { SectionHeading } from '@/components/marketing/SectionHeading'
import { Reveal } from '@/components/marketing/Reveal'
import { PricingTable } from '@/components/marketing/PricingTable'
import { FaqColumn, type FaqItem } from '@/components/marketing/FaqColumn'
import { CtaBlock } from '@/components/marketing/CtaBlock'
import { PRICING_FAQ_KEYS } from '@/components/marketing/config'
import { buildMarketingMetadata } from '@/lib/marketing/seo'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('pricing')
}

export default async function PricingPage() {
  const t = await getTranslations('marketing')
  const faq: FaqItem[] = PRICING_FAQ_KEYS.map((key) => ({
    q: t(`pricingPage.faq.${key}.q`),
    a: t(`pricingPage.faq.${key}.a`),
  }))

  return (
    <>
      <section className="relative overflow-hidden">
        <Atmosphere variant="soft" />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
          <Reveal>
            <SectionHeading
              as="h1"
              align="center"
              title={t('pricingPage.title')}
              subtitle={t('pricingPage.subtitle')}
              titleClassName="text-[clamp(2.4rem,5vw,3.75rem)] leading-[1.04]"
            />
          </Reveal>

          <Reveal className="mx-auto mt-6 max-w-2xl">
            <p className="flex items-start gap-2 rounded-2xl border border-info/30 bg-info/5 px-4 py-3 text-sm text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
              {t('pricingPage.billingNote')}
            </p>
          </Reveal>

          <div className="mt-14">
            <PricingTable />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-8 sm:px-6">
        <Reveal>
          <SectionHeading align="center" title={t('pricingPage.faqTitle')} />
        </Reveal>
        <Reveal className="mt-10">
          <FaqColumn items={faq} />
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
