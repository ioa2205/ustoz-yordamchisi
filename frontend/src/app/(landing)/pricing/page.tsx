import type { Metadata } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Icon, type IconName } from '@/components/landing/kit'
import { HourLight } from '@/components/landing/SunLight'
import { PageHead, TwoTone } from '@/components/landing/PageHead'
import { PricingPlans } from '@/components/landing/PricingPlans'
import { FaqList } from '@/components/landing/FaqList'
import { LessonClosing } from '@/components/landing/Closing'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('pricing')
}

const ASSURANCES: { key: 'card' | 'keep' | 'cancel'; icon: IconName }[] = [
  { key: 'card', icon: 'mail' },
  { key: 'keep', icon: 'download' },
  { key: 'cancel', icon: 'calendar' },
]
const FAQ = ['free', 'when', 'school', 'payment', 'cancel'] as const

export default async function PricingPage() {
  const t = await getTranslations('site.pricing')
  const site = await getTranslations('site')

  return (
    <>
      <PageHead
        id="lp-pg-t"
        className="lp-ph-pricing"
        light={<HourLight hour="afternoon" id="pa" />}
        eyebrow={t('eyebrow')}
        title={<TwoTone lead={t('lead')} tail={t('tail')} />}
        body={t('body')}
        note={
          <p className="lp-early">
            <span className="lp-chip lp-c-green">
              <Icon name="check" />
              {t('earlyAccess')}
            </span>
          </p>
        }
      >
        <PricingPlans />
      </PageHead>

      <section className="lp-sec lp-sec-tight lp-flush-b" aria-label={t('eyebrow')}>
        <div className="lp-frame">
          <ul className="lp-assure">
            {ASSURANCES.map(({ key, icon }) => (
              <li key={key}>
                <span className="lp-vi" aria-hidden="true">
                  <Icon name={icon} />
                </span>
                <div>
                  <p className="lp-vow-t">{t(`assurances.${key}.name`)}</p>
                  <p className="lp-vow-d">{t(`assurances.${key}.text`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="lp-sec lp-sec-after" aria-labelledby="lp-faq-t">
        <div className="lp-frame lp-split lp-split-top">
          <div>
            <h2 className="lp-h2" id="lp-faq-t">
              <TwoTone lead={t('faq.lead')} tail={t('faq.tail')} />
            </h2>
            <p className="lp-lede">
              {site('faq.body')}{' '}
              <Link href="/contact" className="lp-link-t">
                {site('faq.contactLink')}
              </Link>
            </p>
          </div>
          <FaqList
            items={FAQ.map((key) => ({ q: t(`faq.items.${key}.q`), a: t(`faq.items.${key}.a`) }))}
          />
        </div>
      </section>

      <LessonClosing />
    </>
  )
}
