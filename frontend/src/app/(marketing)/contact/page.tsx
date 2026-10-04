import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { Wrap } from '@/components/site/primitives'
import { ContactForm } from '@/components/site/ContactForm'
import { DayHeadline, DaySection, PageOpening, Sheet } from '@/components/site/day/kit'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('contact')
}

export default async function ContactPage() {
  const t = await getTranslations('site.contact')
  return (
    <>
      <PageOpening
        day={0.8}
        cover={0.3}
        minute={1110}
        eyebrow={t('eyebrow')}
        lead={t('lead')}
        tail={t('tail')}
        body={t('body')}
      >
        <p className="uyd-fine">{t('response')}</p>
      </PageOpening>
      <DaySection day={0.86} cover={0.3} minute={1170} labelledBy="compose-title">
        <Wrap className="uyd-split-grid">
          <Reveal className="uyd-split-copy uyd-txt">
            <p className="uyd-eyebrow">{t('form.title')}</p>
            <DayHeadline id="compose-title" lead={t('form.subtitle')} />
            <p className="uyd-body">{t('form.guidance')}</p>
          </Reveal>
          <Reveal className="uyd-split-sheet" delay={80}>
            <Sheet variant="lamp" className="uyd-product-sheet">
              <ContactForm />
            </Sheet>
          </Reveal>
        </Wrap>
      </DaySection>
      <DaySection
        day={0.92}
        cover={0.3}
        minute={1220}
        labelledBy="direct-title"
        className="uyd-contact-direct"
      >
        <Wrap>
          <Reveal>
            <Sheet variant="night">
              <h2 className="sr-only" id="direct-title">
                {t('direct.eyebrow')}
              </h2>
              <dl className="uyd-direct">
                {(['general', 'schools', 'place'] as const).map((key) => (
                  <div key={key}>
                    <dt>{t(`direct.${key}.label`)}</dt>
                    <dd>
                      {key === 'place' ? (
                        t(`direct.${key}.value`)
                      ) : (
                        <a href={`mailto:${t(`direct.${key}.value`)}`}>
                          {t(`direct.${key}.value`)}
                        </a>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </Sheet>
          </Reveal>
        </Wrap>
      </DaySection>
    </>
  )
}
