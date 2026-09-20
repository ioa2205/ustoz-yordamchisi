import type { Metadata } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Info } from 'lucide-react'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { Eyebrow, Wrap } from '@/components/site/primitives'
import { ClosingCta, FaqSection } from '@/components/site/sections'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('pricing')
}

const PLANS: ReadonlyArray<{
  key: 'free' | 'teacher' | 'school'
  href: '/register' | '/contact'
  featured?: boolean
  outline?: boolean
}> = [
  { key: 'free', href: '/register' },
  { key: 'teacher', href: '/register', featured: true },
  { key: 'school', href: '/contact', outline: true },
]

const FEATURE_KEYS = ['a', 'b', 'c', 'd'] as const
const FAQ_KEYS = ['free', 'when', 'school', 'cancel'] as const

export default async function PricingPage() {
  const t = await getTranslations('site.pricing')

  return (
    <>
      <section className="uya-pricing-head" aria-labelledby="pricing-title">
        <Wrap>
          <div className="uya-pricing-head-grid">
            <Reveal>
              <Eyebrow accent>{t('eyebrow')}</Eyebrow>
              <h1 id="pricing-title" className="uya-display">{t('lead')} <span>{t('tail')}</span></h1>
            </Reveal>
            <Reveal className="uya-pricing-intro" delay={80}>
              <p>{t('body')}</p>
              <small><Info aria-hidden="true" /> {t('earlyAccess')}</small>
            </Reveal>
          </div>
        </Wrap>
      </section>

      <section className="uya-pricing-section" aria-label={t('eyebrow')}>
        <Wrap>
          <Reveal>
            <ul className="uya-price-grid">
              {PLANS.map((plan) => (
                <li key={plan.key} data-featured={plan.featured ? 'true' : undefined}>
                  <div className="uya-price-plan-head">
                    {plan.featured ? <small><i /> {t('mostPopular')}</small> : null}
                    <h2>{t(`plans.${plan.key}.name`)}</h2>
                    <p>{t(`plans.${plan.key}.note`)}</p>
                  </div>
                  <div className="uya-price-amount">
                    <strong>{t(`plans.${plan.key}.price`)}</strong>
                    <span>{t(`plans.${plan.key}.unit`)}</span>
                  </div>
                  <ul className="uya-price-features">
                    {FEATURE_KEYS.map((key) => <li key={key}>{t(`plans.${plan.key}.features.${key}`)}</li>)}
                  </ul>
                  <Link href={plan.href} className={plan.outline ? 'uy-btn uy-btn-outline' : 'uy-btn'}>
                    {t(`plans.${plan.key}.cta`)}
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>

          <ul className="uya-price-assurances">
            {(['card', 'keep', 'cancel'] as const).map((key, index) => (
              <Reveal as="li" key={key} delay={index * 70}>
                <h3>{t(`assurances.${key}.name`)}</h3>
                <p>{t(`assurances.${key}.text`)}</p>
              </Reveal>
            ))}
          </ul>
        </Wrap>
      </section>

      <FaqSection namespace="site.pricing.faq" keys={FAQ_KEYS} />
      <ClosingCta />
    </>
  )
}
