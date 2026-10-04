import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { CtaLink, Wrap } from '@/components/site/primitives'
import { ClosingCta } from '@/components/site/sections'
import {
  DayHeadline,
  DaySection,
  PageOpening,
  Sheet,
  ThreadLink,
  Vows,
} from '@/components/site/day/kit'
import {
  TodaySheet,
  BriefSheet,
  LiveSheet,
  ResultsSheet,
} from '@/components/site/day/sheets-product'
import { ThreadCard } from '@/components/site/day/sheets-home'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('product')
}

export default async function ProductPage() {
  const t = await getTranslations('site.features')
  const th = await getTranslations('site.home.control')
  const stages = [
    {
      key: 'copilot',
      id: 'before-the-bell',
      day: 0.24,
      cover: 0.46,
      minute: 510,
      sheet: <BriefSheet />,
    },
    {
      key: 'scribe',
      id: 'while-you-teach',
      day: 0.38,
      cover: 0.6,
      minute: 600,
      sheet: <LiveSheet />,
      mirrored: true,
    },
    {
      key: 'gradebook',
      id: 'after-the-bell',
      day: 0.5,
      cover: 0.5,
      minute: 810,
      sheet: <ResultsSheet />,
    },
  ] as const
  return (
    <>
      <PageOpening
        day={0.04}
        cover={0.5}
        minute={450}
        eyebrow={t('eyebrow')}
        lead={t('lead')}
        tail={t('tail')}
        body={t('body')}
        action={
          <CtaLink href="/register" arrow={false}>
            {t('primary')}
          </CtaLink>
        }
        aside={<TodaySheet />}
      />
      <DaySection day={0.14} cover={0.4} minute={480} labelledBy="difference-title">
        <Wrap className="uyd-diff-head">
          <Reveal className="uyd-txt">
            <p className="uyd-eyebrow">{t('difference.eyebrow')}</p>
            <DayHeadline
              id="difference-title"
              lead={t('difference.lead')}
              tail={t('difference.tail')}
            />
          </Reveal>
          <Reveal as="p" className="uyd-body" delay={120}>
            {t('difference.body')}
          </Reveal>
        </Wrap>
      </DaySection>
      {stages.map((stage) => (
        <DaySection
          key={stage.key}
          id={stage.id}
          day={stage.day}
          cover={stage.cover}
          minute={stage.minute}
          labelledBy={`${stage.id}-title`}
        >
          <Wrap className={`uyd-split-grid ${'mirrored' in stage ? 'uyd-mirrored' : ''}`}>
            <Reveal className="uyd-split-copy uyd-txt">
              <p className="uyd-eyebrow">{t(`${stage.key}.eyebrow`)}</p>
              <DayHeadline
                id={`${stage.id}-title`}
                lead={t(`${stage.key}.lead`)}
                tail={t(`${stage.key}.tail`)}
              />
              <p className="uyd-body">{t(`${stage.key}.body`)}</p>
              <Sheet className="uyd-section-sheet">
                <ul className="uyd-points">
                  {(['a', 'b', 'c', 'd'] as const).map((key) => (
                    <li key={key}>{t(`${stage.key}.points.${key}`)}</li>
                  ))}
                </ul>
              </Sheet>
            </Reveal>
            <Reveal className="uyd-split-sheet" delay={120}>
              {stage.sheet}
            </Reveal>
          </Wrap>
        </DaySection>
      ))}
      <DaySection
        day={0.6}
        cover={0.8}
        minute={900}
        className="uyd-thr"
        labelledBy="continuity-title"
      >
        <Wrap className="uyd-centered">
          <Reveal>
            <DayHeadline id="continuity-title" lead={t('library.lead')} tail={t('library.tail')} />
            <p className="uyd-body">{t('library.body')}</p>
          </Reveal>
        </Wrap>
        <ThreadCard />
      </DaySection>
      <DaySection day={0.8} cover={0.33} minute={1120} labelledBy="boundary-title">
        <Wrap>
          <Reveal className="uyd-txt">
            <p className="uyd-eyebrow">{t('honest.eyebrow')}</p>
            <DayHeadline id="boundary-title" lead={t('honest.lead')} />
            <p className="uyd-body">{t('honest.body')}</p>
            <div className="uyd-actions">
              <ThreadLink href="/about">{t('honest.cta')}</ThreadLink>
            </div>
          </Reveal>
          <Vows
            items={(['edit', 'privacy', 'languages'] as const).map((key) => ({
              name: th(`items.${key}.name`),
              text: th(`items.${key}.text`),
            }))}
          />
        </Wrap>
      </DaySection>
      <ClosingCta />
    </>
  )
}
