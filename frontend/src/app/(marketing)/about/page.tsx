import type { Metadata } from 'next'
import Image from 'next/image'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Reveal } from '@/components/site/Reveal'
import { Wrap } from '@/components/site/primitives'
import { ClosingCta } from '@/components/site/sections'
import {
  DayHeadline,
  DaySection,
  Node,
  PageOpening,
  Sheet,
  ThreadLink,
  Vows,
} from '@/components/site/day/kit'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('about')
}

export default async function AboutPage() {
  const t = await getTranslations('site.about')
  return (
    <>
      <PageOpening
        day={0.52}
        cover={0.45}
        minute={900}
        eyebrow={t('eyebrow')}
        lead={t('lead')}
        tail={t('tail')}
        body={t('body')}
        aside={
          <figure className="uyd-photo">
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
              <a
                href="https://commons.wikimedia.org/wiki/File:Tashkent_skyline_2019.jpg"
                target="_blank"
                rel="noreferrer"
              >
                {t('photoCredit')}
              </a>
            </figcaption>
          </figure>
        }
      >
        <p className="uyd-fine">{t('place')}</p>
      </PageOpening>
      <DaySection day={0.6} cover={0.6} minute={960} labelledBy="statement-title">
        <Wrap className="uyd-centered">
          <Reveal>
            <DayHeadline id="statement-title" lead={t('band.lead')} tail={t('band.tail')} />
            <p className="uyd-body">{t('band.body')}</p>
          </Reveal>
          <Reveal>
            <Sheet className="uyd-cycle">
              <ol>
                {(['plan', 'teach', 'follow'] as const).map((key, i) => (
                  <li key={key}>
                    <Node state={i === 0 ? 'done' : i === 1 ? 'now' : 'next'} />
                    <h3>{t(`band.cycle.${key}`)}</h3>
                  </li>
                ))}
              </ol>
            </Sheet>
          </Reveal>
        </Wrap>
      </DaySection>
      <DaySection day={0.8} cover={0.33} minute={1110} labelledBy="principles-title">
        <Wrap className="uyd-split-grid uyd-principles">
          <Reveal className="uyd-split-copy uyd-txt">
            <p className="uyd-eyebrow">{t('principles.eyebrow')}</p>
            <DayHeadline
              id="principles-title"
              lead={t('principles.lead')}
              tail={t('principles.tail')}
            />
          </Reveal>
          <Reveal className="uyd-split-sheet" delay={120}>
            <Sheet variant="lamp" className="uyd-product-sheet">
              <dl className="uyd-ledger">
                {(['decision', 'uzbek', 'data', 'pricing'] as const).map((key) => (
                  <div key={key}>
                    <dt>{t(`principles.items.${key}.name`)}</dt>
                    <dd>{t(`principles.items.${key}.text`)}</dd>
                  </div>
                ))}
              </dl>
            </Sheet>
          </Reveal>
        </Wrap>
      </DaySection>
      <DaySection day={0.86} cover={0.3} minute={1170} labelledBy="team-title">
        <Wrap>
          <Reveal className="uyd-txt">
            <DayHeadline id="team-title" lead={t('team.lead')} tail={t('team.tail')} />
            <p className="uyd-body">{t('team.body')}</p>
          </Reveal>
          <Vows
            items={(['product', 'pedagogy', 'schools'] as const).map((key) => ({
              name: t(`team.roles.${key}.name`),
              text: t(`team.roles.${key}.text`),
            }))}
          />
          <div className="uyd-actions uyd-section-sheet">
            <ThreadLink href="/contact">{t('team.joinCta')}</ThreadLink>
          </div>
        </Wrap>
      </DaySection>
      <DaySection day={0.9} cover={0.3} minute={1200} labelledBy="refusal-title">
        <Wrap className="uyd-centered">
          <Reveal>
            <DayHeadline id="refusal-title" lead={t('refusal.title')} />
            <p className="uyd-body">{t('refusal.body')}</p>
          </Reveal>
        </Wrap>
      </DaySection>
      <ClosingCta
        day={0.95}
        minute={1240}
        lead={t('cta.title')}
        primary={{ label: t('cta.primary'), href: '/contact' }}
        secondary={{ label: t('cta.secondary'), href: '/product' }}
      />
    </>
  )
}
