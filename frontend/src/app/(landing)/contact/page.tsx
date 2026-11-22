import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Icon } from '@/components/landing/kit'
import { EveningLight } from '@/components/landing/SunLight'
import { PageHead, TwoTone } from '@/components/landing/PageHead'
import { ContactForm } from '@/components/landing/ContactForm'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('contact')
}

export default async function ContactPage() {
  const t = await getTranslations('site.contact')
  return (
    <PageHead
      id="lp-pg-t"
      className="lp-ph-contact"
      light={<EveningLight id="pc" />}
      eyebrow={t('eyebrow')}
      title={<TwoTone lead={t('lead')} tail={t('tail')} />}
      body={t('body')}
      note={
        <>
          <p className="lp-fine lp-reply">
            <Icon name="clock" />
            {t('response')}
          </p>
          <ul className="lp-mails" aria-label={t('direct.eyebrow')}>
            {(['general', 'schools'] as const).map((key) => (
              <li key={key}>
                <a href={`mailto:${t(`direct.${key}.value`)}`}>
                  <span className="lp-vi" aria-hidden="true">
                    <Icon name={key === 'general' ? 'mail' : 'school'} />
                  </span>
                  <span>
                    <small>{t(`direct.${key}.label`)}</small>
                    <b>{t(`direct.${key}.value`)}</b>
                  </span>
                  <Icon name="arrow" className="lp-arr" />
                </a>
              </li>
            ))}
          </ul>
        </>
      }
      aside={<ContactForm />}
    />
  )
}
