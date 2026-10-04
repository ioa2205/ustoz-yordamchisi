import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { CtaLink, Wrap } from '@/components/site/primitives'
import { ClosingCta } from '@/components/site/sections'
import { DayHeadline, DaySection, PageOpening, Sheet, Vows } from '@/components/site/day/kit'
import {
  SchoolWeekSheet,
  SharedLibrarySheet,
  PilotThread,
} from '@/components/site/day/sheets-schools'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('schools')
}

export default async function ForSchoolsPage() {
  const t = await getTranslations('site.schools')
  return (
    <>
      <PageOpening
        day={0.3}
        cover={0.45}
        minute={600}
        eyebrow={t('eyebrow')}
        lead={t('lead')}
        tail={t('tail')}
        body={t('body')}
        action={
          <CtaLink href="/contact" arrow={false}>
            {t('cta.primary')}
          </CtaLink>
        }
        aside={<SchoolWeekSheet />}
      />
      <DaySection day={0.36} cover={0.42} minute={660} labelledBy="value-title">
        <Wrap>
          <Reveal className="uyd-txt">
            <DayHeadline id="value-title" lead={t('value.lead')} tail={t('value.tail')} />
            <p className="uyd-body">{t('value.body')}</p>
          </Reveal>
          <Reveal>
            <Sheet className="uyd-value-grid">
              {(['consistency', 'library', 'visibility', 'roles'] as const).map((key) => (
                <div key={key}>
                  <h3>{t(`value.items.${key}.name`)}</h3>
                  <p>{t(`value.items.${key}.text`)}</p>
                </div>
              ))}
            </Sheet>
          </Reveal>
        </Wrap>
      </DaySection>
      <DaySection day={0.42} cover={0.5} minute={720} labelledBy="library-title">
        <Wrap>
          <Reveal>
            <DayHeadline id="library-title" lead={t('library.title')} />
          </Reveal>
          <Reveal className="uyd-section-sheet" delay={120}>
            <SharedLibrarySheet />
          </Reveal>
          <p className="uyd-fine">{t('library.caption')}</p>
        </Wrap>
      </DaySection>
      <DaySection day={0.48} cover={0.45} minute={780} labelledBy="roles-title">
        <Wrap className="uyd-split-grid">
          <Reveal className="uyd-split-copy">
            <DayHeadline id="roles-title" lead={t('roles.title')} />
          </Reveal>
          <Reveal className="uyd-split-sheet" delay={120}>
            <Sheet className="uyd-product-sheet">
              <dl className="uyd-ledger">
                {(['teacher', 'head', 'admin'] as const).map((key) => (
                  <div key={key}>
                    <dt>{t(`roles.${key}.name`)}</dt>
                    <dd>{t(`roles.${key}.scope`)}</dd>
                  </div>
                ))}
              </dl>
            </Sheet>
          </Reveal>
        </Wrap>
      </DaySection>
      <DaySection day={0.56} cover={0.6} minute={870} labelledBy="rollout-title">
        <Wrap>
          <Reveal>
            <DayHeadline id="rollout-title" lead={t('rollout.lead')} tail={t('rollout.tail')} />
          </Reveal>
          <PilotThread />
          <p className="uyd-fine">{t('rollout.note')}</p>
        </Wrap>
      </DaySection>
      <DaySection day={0.8} cover={0.33} minute={1110} labelledBy="assurance-title">
        <Wrap>
          <Reveal className="uyd-txt">
            <p className="uyd-eyebrow">{t('assurance.eyebrow')}</p>
            <DayHeadline
              id="assurance-title"
              lead={t('assurance.lead')}
              tail={t('assurance.tail')}
            />
          </Reveal>
          <Vows
            items={(['data', 'exit', 'pricing'] as const).map((key) => ({
              name: t(`assurance.items.${key}.name`),
              text: t(`assurance.items.${key}.text`),
            }))}
          />
        </Wrap>
      </DaySection>
      <ClosingCta
        lead={t('cta.lead')}
        tail={t('cta.tail')}
        body={t('cta.body')}
        primary={{ label: t('cta.primary'), href: '/contact' }}
        secondary={{ label: t('cta.secondary'), href: '/pricing' }}
      />
    </>
  )
}
