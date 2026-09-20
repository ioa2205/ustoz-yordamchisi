import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { CtaLink, Eyebrow, Wrap } from '@/components/site/primitives'
import { ClosingCta, TrustStrip } from '@/components/site/sections'
import {
  ClassBriefPreview,
  ContinuityPreview,
  DashboardPreview,
  LiveLessonPreview,
  ResultsPreview,
} from '@/components/site/approved-mocks'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('product')
}

export default async function ProductPage() {
  const t = await getTranslations('site.features')

  const moments = [
    { key: 'copilot', id: 'before-the-bell', preview: <ClassBriefPreview /> },
    { key: 'scribe', id: 'while-you-teach', preview: <LiveLessonPreview /> },
    { key: 'gradebook', id: 'after-the-bell', preview: <ResultsPreview /> },
  ] as const

  return (
    <>
      <section className="uya-sky uya-sub-hero" aria-labelledby="product-title">
        <Wrap>
          <Reveal className="uya-hero-copy">
            <Eyebrow>{t('eyebrow')}</Eyebrow>
            <h1 id="product-title" className="uya-display">
              {t('lead')} <span>{t('tail')}</span>
            </h1>
            <p>{t('body')}</p>
            <CtaLink href="/register" arrow={false}>{t('primary')}</CtaLink>
          </Reveal>
          <Reveal className="uya-dashboard-wrap" delay={90}>
            <DashboardPreview />
          </Reveal>
        </Wrap>
      </section>

      <section className="uya-section" aria-labelledby="product-difference-title">
        <Wrap>
          <div className="uya-editorial-split">
            <Reveal>
              <Eyebrow accent>{t('difference.eyebrow')}</Eyebrow>
              <h2 id="product-difference-title" className="uya-h2">
                {t('difference.lead')} <span>{t('difference.tail')}</span>
              </h2>
            </Reveal>
            <Reveal className="uya-rule-copy" delay={80}>
              <p>{t('difference.body')}</p>
            </Reveal>
          </div>
        </Wrap>
      </section>

      <div className="uya-moments">
        {moments.map((moment, index) => (
          <section className="uya-moment" id={moment.id} key={moment.key} aria-labelledby={`${moment.id}-title`}>
            <Wrap>
              <Reveal className="uya-moment-head">
                <Eyebrow accent>{t(`${moment.key}.eyebrow`)}</Eyebrow>
                <h2 id={`${moment.id}-title`} className="uya-h2">
                  {t(`${moment.key}.lead`)} <span>{t(`${moment.key}.tail`)}</span>
                </h2>
                <p>{t(`${moment.key}.body`)}</p>
              </Reveal>
              <Reveal delay={80}>{moment.preview}</Reveal>
              {index < moments.length - 1 ? <hr /> : null}
            </Wrap>
          </section>
        ))}
      </div>

      <section className="uya-sky uya-continuity-band" aria-labelledby="nothing-over-title">
        <Wrap>
          <Reveal>
            <h2 id="nothing-over-title" className="uya-h2 uya-center">
              {t('library.lead')} <span>{t('library.tail')}</span>
            </h2>
            <p>{t('library.body')}</p>
          </Reveal>
          <Reveal delay={70}><ContinuityPreview /></Reveal>
        </Wrap>
      </section>

      <section className="uya-trust uya-product-trust" aria-labelledby="boundary-title">
        <Wrap>
          <Reveal>
            <Eyebrow accent>{t('honest.eyebrow')}</Eyebrow>
            <h2 id="boundary-title">{t('honest.lead')}</h2>
            <p>{t('honest.body')}</p>
          </Reveal>
          <TrustStrip />
        </Wrap>
      </section>

      <ClosingCta />
    </>
  )
}
