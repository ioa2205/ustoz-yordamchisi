import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Clock3 } from 'lucide-react'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { Eyebrow, Wrap } from '@/components/site/primitives'
import { ContactForm } from '@/components/site/ContactForm'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('contact')
}

export default async function ContactPage() {
  const t = await getTranslations('site.contact')
  const direct: Array<{
    key: 'general' | 'schools' | 'place'
    href?: string
  }> = [
    { key: 'general', href: `mailto:${t('direct.general.value')}` },
    { key: 'schools', href: `mailto:${t('direct.schools.value')}` },
    { key: 'place' },
  ] as const

  return (
    <>
      <section className="uya-contact-intro" aria-labelledby="contact-title">
        <Wrap>
          <div className="uya-contact-intro-grid">
            <Reveal className="uya-contact-title">
              <Eyebrow accent>{t('eyebrow')}</Eyebrow>
              <h1 id="contact-title" className="uya-display">{t('lead')} <span>{t('tail')}</span></h1>
            </Reveal>
            <Reveal className="uya-contact-note" delay={80}>
              <p>{t('body')}</p>
              <small><Clock3 aria-hidden="true" /> {t('response')}</small>
            </Reveal>
            <div className="uya-contact-sky" aria-hidden="true" />
          </div>
        </Wrap>
      </section>

      <section className="uya-contact-compose">
        <Wrap>
          <div className="uya-contact-compose-grid">
            <Reveal className="uya-contact-form-intro">
              <Eyebrow>{t('form.title')}</Eyebrow>
              <h2>{t('form.subtitle')}</h2>
              <p>{t('form.guidance')}</p>
            </Reveal>
            <Reveal delay={80}><ContactForm /></Reveal>
          </div>
        </Wrap>
      </section>

      <section className="uya-contact-direct" aria-label={t('direct.eyebrow')}>
        <Wrap>
          <Reveal>
            <Eyebrow>{t('direct.eyebrow')}</Eyebrow>
          </Reveal>
          <ul>
            {direct.map((item, index) => (
              <Reveal as="li" key={item.key} delay={index * 60}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <strong>{t(`direct.${item.key}.label`)}</strong>
                  {item.href ? <a href={item.href}>{t(`direct.${item.key}.value`)}</a> : <p>{t(`direct.${item.key}.value`)}</p>}
                </div>
              </Reveal>
            ))}
          </ul>
        </Wrap>
      </section>
    </>
  )
}
