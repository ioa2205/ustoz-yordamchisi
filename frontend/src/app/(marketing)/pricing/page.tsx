import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { CtaLink, Wrap } from '@/components/site/primitives'
import { ClosingCta, FaqSection } from '@/components/site/sections'
import { DaySection, Node, PageOpening, Sheet, Vows } from '@/components/site/day/kit'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('pricing')
}

const PLANS = [
  { key: 'free', href: '/register' },
  { key: 'teacher', href: '/register', featured: true },
  { key: 'school', href: '/contact', outline: true },
] as const
const FEATURE_KEYS = ['a', 'b', 'c', 'd'] as const
const FAQ_KEYS = ['free', 'when', 'school', 'cancel'] as const

export default async function PricingPage() {
  const t = await getTranslations('site.pricing')
  return (
    <>
      <PageOpening
        day={0.44}
        cover={0.42}
        minute={750}
        eyebrow={t('eyebrow')}
        lead={t('lead')}
        tail={t('tail')}
        body={t('body')}
      >
        <p className="uyd-fine uyd-early">
          <Node state="now" />
          {t('earlyAccess')}
        </p>
      </PageOpening>
      <DaySection day={0.5} cover={0.45} minute={810}>
        <Wrap>
          <Reveal>
            <Sheet className="uyd-pricing-sheet">
              <ul className="uyd-price-grid">
                {PLANS.map((plan) => (
                  <li
                    key={plan.key}
                    data-plan={plan.key}
                    data-featured={'featured' in plan ? 'true' : undefined}
                  >
                    <div className="uyd-price-plan-head">
                      {'featured' in plan ? (
                        <small className="uyd-sheet-caps">
                          <Node state="now" />
                          {t('mostPopular')}
                        </small>
                      ) : null}
                      <h2>{t(`plans.${plan.key}.name`)}</h2>
                      <p>{t(`plans.${plan.key}.note`)}</p>
                    </div>
                    <div className="uyd-price-amount">
                      <strong>{t(`plans.${plan.key}.price`)}</strong>
                      <span>{t(`plans.${plan.key}.unit`)}</span>
                    </div>
                    <ul className="uyd-price-features">
                      {FEATURE_KEYS.map((key) => (
                        <li key={key}>{t(`plans.${plan.key}.features.${key}`)}</li>
                      ))}
                    </ul>
                    <CtaLink
                      href={plan.href}
                      tone={'outline' in plan ? 'outline' : 'ink'}
                      arrow={false}
                    >
                      {t(`plans.${plan.key}.cta`)}
                    </CtaLink>
                  </li>
                ))}
              </ul>
            </Sheet>
          </Reveal>
        </Wrap>
      </DaySection>
      <DaySection day={0.58} cover={0.4} minute={900}>
        <Wrap>
          <Vows
            variant="quiet"
            items={(['card', 'keep', 'cancel'] as const).map((key) => ({
              name: t(`assurances.${key}.name`),
              text: t(`assurances.${key}.text`),
            }))}
          />
        </Wrap>
      </DaySection>
      <FaqSection namespace="site.pricing.faq" keys={FAQ_KEYS} />
      <ClosingCta />
    </>
  )
}
