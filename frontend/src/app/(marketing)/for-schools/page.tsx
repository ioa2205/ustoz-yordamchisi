import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Database, FileDown, LockKeyhole } from 'lucide-react'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { CtaLink, Eyebrow, TextLink, Wrap } from '@/components/site/primitives'
import {
  PilotTimeline,
  SchoolOverviewPreview,
  SharedLibraryPreview,
} from '@/components/site/approved-mocks'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('schools')
}

const ASSURANCES = [
  { key: 'data', icon: Database },
  { key: 'exit', icon: FileDown },
  { key: 'pricing', icon: LockKeyhole },
] as const

export default async function ForSchoolsPage() {
  const t = await getTranslations('site.schools')
  const steps = ['one', 'two', 'three'] as const

  return (
    <>
      <section className="uya-sky uya-sub-hero" aria-labelledby="schools-title">
        <Wrap>
          <Reveal className="uya-hero-copy">
            <Eyebrow>{t('eyebrow')}</Eyebrow>
            <h1 id="schools-title" className="uya-display">{t('lead')} <span>{t('tail')}</span></h1>
            <p>{t('body')}</p>
            <CtaLink href="/contact" arrow={false}>{t('cta.primary')}</CtaLink>
          </Reveal>
          <Reveal className="uya-school-preview-wrap" delay={90}><SchoolOverviewPreview /></Reveal>
        </Wrap>
      </section>

      <section className="uya-section" aria-labelledby="school-change-title">
        <Wrap>
          <div className="uya-editorial-split">
            <Reveal>
              <Eyebrow accent>{t('value.eyebrow')}</Eyebrow>
              <h2 id="school-change-title" className="uya-h2">{t('value.lead')} <span>{t('value.tail')}</span></h2>
            </Reveal>
            <Reveal className="uya-rule-copy" delay={80}><p>{t('value.body')}</p></Reveal>
          </div>
        </Wrap>
      </section>

      <section className="uya-section uya-library-section" aria-labelledby="library-title">
        <Wrap>
          <Reveal><h2 id="library-title" className="uya-h2">{t('library.title')}</h2></Reveal>
          <Reveal delay={70}><SharedLibraryPreview /></Reveal>
          <p className="uya-caption">{t('library.caption')}</p>
        </Wrap>
      </section>

      <section className="uya-section" aria-labelledby="roles-title">
        <Wrap>
          <div className="uya-editorial-split uya-roles-split">
            <Reveal><h2 id="roles-title" className="uya-h2">{t('roles.title')}</h2></Reveal>
            <Reveal delay={70}>
              <dl className="uya-role-ledger">
                {(['teacher', 'head', 'admin'] as const).map((role) => (
                  <div key={role}><dt>{t(`roles.${role}.name`)}</dt><dd>{t(`roles.${role}.scope`)}</dd></div>
                ))}
              </dl>
            </Reveal>
          </div>
        </Wrap>
      </section>

      <section className="uya-pale-section" aria-labelledby="pilot-title">
        <Wrap>
          <Reveal><h2 id="pilot-title" className="uya-h2">{t('rollout.lead')} {t('rollout.tail')}</h2></Reveal>
          <PilotTimeline labels={steps.map((step) => t(`rollout.steps.${step}.name`)) as [string, string, string]} />
          <p>{t('rollout.note')}</p>
        </Wrap>
      </section>

      <section className="uya-section" aria-labelledby="record-title">
        <Wrap>
          <div className="uya-editorial-split uya-record-split">
            <Reveal><h2 id="record-title" className="uya-h2">{t('assurance.eyebrow')}</h2></Reveal>
            <Reveal delay={70}>
              <ul className="uya-record-list">
                {ASSURANCES.map(({ key, icon: Icon }) => (
                  <li key={key}><Icon aria-hidden="true" /><span><strong>{t(`assurance.items.${key}.name`)}</strong><small>{t(`assurance.items.${key}.text`)}</small></span></li>
                ))}
              </ul>
            </Reveal>
          </div>
        </Wrap>
      </section>

      <section className="uya-sky uya-final-cta" aria-labelledby="school-cta-title">
        <Wrap>
          <Reveal>
            <h2 id="school-cta-title">{t('cta.lead')} {t('cta.tail')}</h2>
            <p>{t('cta.body')}</p>
            <div><CtaLink href="/contact" arrow={false}>{t('cta.primary')}</CtaLink><TextLink href="/pricing">{t('cta.secondary')}</TextLink></div>
          </Reveal>
        </Wrap>
      </section>
    </>
  )
}
