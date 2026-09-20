import type { Metadata } from 'next'
import Image from 'next/image'
import { getTranslations } from 'next-intl/server'
import { MapPin } from 'lucide-react'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { CtaLink, Eyebrow, TextLink, Wrap } from '@/components/site/primitives'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('about')
}

export default async function AboutPage() {
  const t = await getTranslations('site.about')
  const principles = ['decision', 'uzbek', 'data', 'pricing'] as const
  const roles = ['product', 'pedagogy', 'schools'] as const

  return (
    <>
      <section className="uya-about-head" aria-labelledby="about-title">
        <Wrap>
          <div className="uya-about-grid">
            <Reveal className="uya-about-copy">
              <Eyebrow accent>{t('eyebrow')}</Eyebrow>
              <h1 id="about-title" className="uya-display">{t('lead')} <span>{t('tail')}</span></h1>
              <p>{t('body')}</p>
              <small><MapPin aria-hidden="true" /> {t('place')}</small>
            </Reveal>
            <Reveal delay={80}>
              <figure className="uya-tashkent-photo">
                <Image
                  src="/marketing/tashkent-skyline-2019.jpg"
                  alt={t('photoAlt')}
                  width={1280}
                  height={854}
                  priority
                  sizes="(max-width: 899px) 100vw, 48vw"
                />
                <figcaption>
                  <span>{t('photoCaption')}</span>
                  <a href="https://commons.wikimedia.org/wiki/File:Tashkent_skyline_2019.jpg" target="_blank" rel="noreferrer">{t('photoCredit')}</a>
                </figcaption>
              </figure>
            </Reveal>
          </div>
        </Wrap>
      </section>

      <section className="uya-sky uya-about-statement" aria-labelledby="about-statement-title">
        <Wrap><Reveal><h2 id="about-statement-title">{t('band.lead')} <span>{t('band.tail')}</span></h2><p>{t('band.body')}</p></Reveal></Wrap>
      </section>

      <section className="uya-section" aria-labelledby="principles-title">
        <Wrap>
          <Reveal className="uya-principles-head"><Eyebrow accent>{t('principles.eyebrow')}</Eyebrow><h2 id="principles-title" className="uya-h2">{t('principles.lead')} {t('principles.tail')}</h2></Reveal>
          <ol className="uya-principles">
            {principles.map((key, index) => (
              <Reveal as="li" key={key} delay={index * 55}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div><h3>{t(`principles.items.${key}.name`)}</h3><p>{t(`principles.items.${key}.text`)}</p></div>
              </Reveal>
            ))}
          </ol>
        </Wrap>
      </section>

      <section className="uya-section" aria-labelledby="team-title">
        <Wrap>
          <div className="uya-editorial-split uya-team-split">
            <Reveal><h2 id="team-title" className="uya-h2">{t('team.lead')} <span>{t('team.tail')}</span></h2></Reveal>
            <Reveal delay={70}>
              <dl className="uya-role-ledger">
                {roles.map((role) => <div key={role}><dt>{t(`team.roles.${role}.name`)}</dt><dd>{t(`team.roles.${role}.text`)}</dd></div>)}
              </dl>
              <TextLink href="/contact">{t('team.joinCta')}</TextLink>
            </Reveal>
          </div>
        </Wrap>
      </section>

      <section className="uya-pale-section uya-refusal" aria-labelledby="refusal-title">
        <Wrap><Reveal><h2 id="refusal-title" className="uya-h2">{t('refusal.title')}</h2><p>{t('refusal.body')}</p></Reveal></Wrap>
      </section>

      <section className="uya-sky uya-final-cta" aria-labelledby="about-cta-title">
        <Wrap><Reveal><h2 id="about-cta-title">{t('cta.title')}</h2><div><CtaLink href="/contact" arrow={false}>{t('cta.primary')}</CtaLink><TextLink href="/product">{t('cta.secondary')}</TextLink></div></Reveal></Wrap>
      </section>
    </>
  )
}
