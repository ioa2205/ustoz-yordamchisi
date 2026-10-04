import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { CtaLink, Wrap } from '@/components/site/primitives'
import { ClosingCta } from '@/components/site/sections'
import { DayHeadline, DaySection, ThreadLink, Vows } from '@/components/site/day/kit'
import { HeroVeil } from '@/components/site/day/HeroVeil'
import {
  CompareSheets,
  DraftSheet,
  MorningNote,
  RegisterSheet,
  ThreadCard,
} from '@/components/site/day/sheets-home'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('home')
}

export default async function HomePage() {
  const t = await getTranslations('site.home')
  return (
    <>
      <DaySection day={0} cover={0.5} minute={460} className="uyd-hero" labelledBy="home-title">
        <Wrap className="uyd-hero-grid">
          <div className="uyd-hero-type">
            <p className="uyd-eyebrow">{t('hero.eyebrow')}</p>
            <h1 className="uyd-h1" id="home-title">
              <span className="uyd-l uyd-l1">{t('hero.lines.one')}</span>
              <span className="uyd-l uyd-l2">
                <em>{t('hero.lines.two')}</em>
              </span>
              <span className="uyd-l uyd-l3">{t('hero.lines.three')}</span>
            </h1>
            <HeroVeil />
          </div>
          <div className="uyd-hero-foot">
            <p className="uyd-body">{t('hero.body')}</p>
            <div className="uyd-actions">
              <CtaLink href="/register" arrow={false}>
                {t('hero.primary')}
              </CtaLink>
              <ThreadLink href="/product">{t('hero.secondary')}</ThreadLink>
            </div>
            <p className="uyd-fine">{t('hero.note')}</p>
          </div>
          <div className="uyd-note-slot">
            <MorningNote />
          </div>
        </Wrap>
      </DaySection>
      <DaySection day={0.2} cover={0.46} minute={500} labelledBy="difference-title">
        <Wrap>
          <div className="uyd-diff-head">
            <Reveal className="uyd-txt">
              <p className="uyd-eyebrow">{t('workflow.eyebrow')}</p>
              <DayHeadline
                id="difference-title"
                lead={t('workflow.lead')}
                tail={t('workflow.tail')}
              />
            </Reveal>
            <Reveal className="uyd-body" as="p" delay={120}>
              {t('workflow.body')}
            </Reveal>
          </div>
          <CompareSheets />
        </Wrap>
      </DaySection>
      <DaySection day={0.38} cover={0.8} minute={630} className="uyd-thr" labelledBy="thread-title">
        <Reveal>
          <DayHeadline id="thread-title" lead={t('thread.lead')} tail={t('thread.tail')} />
        </Reveal>
        <ThreadCard />
      </DaySection>
      <DaySection day={0.58} cover={0.5} minute={810} labelledBy="results-title">
        <Wrap className="uyd-res-grid">
          <Reveal className="uyd-txt">
            <p className="uyd-eyebrow">{t('scribe.eyebrow')}</p>
            <DayHeadline id="results-title" lead={t('scribe.lead')} tail={t('scribe.tail')} />
            <p className="uyd-body">{t('scribe.body')}</p>
          </Reveal>
          <Reveal className="uyd-journal-slot" delay={140}>
            <RegisterSheet />
          </Reveal>
        </Wrap>
      </DaySection>
      <DaySection day={0.8} cover={0.33} minute={1120} labelledBy="boundary-title">
        <Wrap className="uyd-ctl-grid">
          <Reveal className="uyd-draft-slot">
            <DraftSheet />
          </Reveal>
          <Reveal className="uyd-txt" delay={140}>
            <p className="uyd-eyebrow">{t('control.eyebrow')}</p>
            <DayHeadline id="boundary-title" lead={t('control.lead')} tail={t('control.tail')} />
            <p className="uyd-body">{t('control.body')}</p>
          </Reveal>
          <Vows
            items={(['edit', 'privacy', 'languages'] as const).map((key) => ({
              name: t(`control.items.${key}.name`),
              text: t(`control.items.${key}.text`),
            }))}
          />
        </Wrap>
      </DaySection>
      <ClosingCta />
    </>
  )
}
