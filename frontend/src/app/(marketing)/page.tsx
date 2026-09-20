import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { CtaLink, Eyebrow, TextLink, Wrap } from '@/components/site/primitives'
import { ClosingCta, TrustStrip } from '@/components/site/sections'
import {
  ContinuityPreview,
  DashboardPreview,
  ResultBarsPreview,
} from '@/components/site/approved-mocks'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('home')
}

export default async function HomePage() {
  const t = await getTranslations('site.home')

  return (
    <>
      <section className="uya-sky uya-home-hero" aria-labelledby="home-title">
        <Wrap>
          <Reveal className="uya-hero-copy">
            <Eyebrow>{t('hero.eyebrow')}</Eyebrow>
            <h1 id="home-title" className="uya-display">
              {t('hero.lead')} <span>{t('hero.tail')}</span>
            </h1>
            <p>{t('hero.body')}</p>
            <div className="uya-hero-actions">
              <CtaLink href="/register" arrow={false}>{t('hero.primary')}</CtaLink>
              <TextLink href="/product">{t('hero.secondary')}</TextLink>
            </div>
          </Reveal>

          <Reveal className="uya-dashboard-wrap" delay={100}>
            <DashboardPreview />
          </Reveal>
        </Wrap>
      </section>

      <section className="uya-section uya-difference" aria-labelledby="difference-title">
        <Wrap>
          <div className="uya-editorial-split">
            <Reveal>
              <Eyebrow accent>{t('workflow.eyebrow')}</Eyebrow>
              <h2 id="difference-title" className="uya-h2">
                {t('workflow.lead')} <span>{t('workflow.tail')}</span>
              </h2>
            </Reveal>
            <Reveal className="uya-rule-copy" delay={80}>
              <p>{t('workflow.body')}</p>
            </Reveal>
          </div>
        </Wrap>
      </section>

      <section className="uya-section uya-continuity-section" aria-labelledby="continuity-title">
        <Wrap>
          <Reveal>
            <h2 id="continuity-title" className="uya-h2 uya-center">{t('workflow.continuityTitle')}</h2>
          </Reveal>
          <Reveal className="uya-sky-panel" delay={80}>
            <ContinuityPreview />
          </Reveal>
        </Wrap>
      </section>

      <section className="uya-section uya-results" aria-labelledby="results-title">
        <Wrap>
          <div className="uya-editorial-split">
            <Reveal>
              <h2 id="results-title" className="uya-h2">
                {t('scribe.lead')} <span>{t('scribe.tail')}</span>
              </h2>
            </Reveal>
            <Reveal className="uya-rule-copy" delay={80}>
              <p>{t('scribe.body')}</p>
              <ResultBarsPreview />
            </Reveal>
          </div>
        </Wrap>
      </section>

      <section className="uya-trust" aria-labelledby="trust-title">
        <Wrap>
          <Reveal>
            <h2 id="trust-title">{t('control.lead')} {t('control.tail')}</h2>
          </Reveal>
          <TrustStrip />
        </Wrap>
      </section>

      <ClosingCta />
    </>
  )
}
