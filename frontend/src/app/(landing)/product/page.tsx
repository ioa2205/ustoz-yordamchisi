import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { cx } from '@/lib/cx'
import { Icon, soft, type IconName } from '@/components/landing/kit'
import { MorningLight } from '@/components/landing/SunLight'
import { PageHead, TwoTone } from '@/components/landing/PageHead'
import { LessonClosing } from '@/components/landing/Closing'
import {
  CHAPTERS,
  ComposerCard,
  DayStrip,
  LibraryStage,
  MarksCard,
  ScribeCard,
} from '@/components/landing/product'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('product')
}

const POINTS = ['a', 'b', 'c', 'd'] as const
const VOWS: { key: 'edit' | 'privacy' | 'languages'; icon: IconName }[] = [
  { key: 'edit', icon: 'edit' },
  { key: 'privacy', icon: 'shield' },
  { key: 'languages', icon: 'globe' },
]
const OBJECTS: Record<(typeof CHAPTERS)[number]['key'], ReactNode> = {
  copilot: <ComposerCard />,
  scribe: <ScribeCard />,
  gradebook: <MarksCard />,
}

export default async function ProductPage() {
  const f = await getTranslations('site.features')
  const t = await getTranslations('landing')
  const home = await getTranslations('site.home')
  const site = await getTranslations('site')

  return (
    <>
      <PageHead
        id="lp-pg-t"
        className="lp-ph-product"
        light={<MorningLight id="pm" />}
        eyebrow={f('eyebrow')}
        title={<TwoTone lead={f('lead')} tail={f('tail')} />}
        body={f('body')}
        actions={
          <>
            <Link href="/register" className="lp-btn lp-btn-ink">
              {f('primary')}
            </Link>
            <Link href="/pricing" className="lp-btn lp-btn-soft">
              {site('closing.pricing')}
              <Icon name="arrow" className="lp-arr" />
            </Link>
          </>
        }
      >
        <DayStrip />
      </PageHead>

      {/* What the class history changes */}
      <section className="lp-sec lp-sec-tight" aria-labelledby="lp-dif-t">
        <div className="lp-frame lp-head-split">
          <h2 className="lp-h2" id="lp-dif-t">
            <TwoTone lead={f('difference.lead')} tail={f('difference.tail')} />
          </h2>
          <p className="lp-lede">{f('difference.body')}</p>
        </div>
      </section>

      {CHAPTERS.map((chapter, i) => (
        <section
          key={chapter.id}
          id={chapter.id}
          className={cx('lp-sec lp-chap-sec', i % 2 === 0 && 'lp-mist')}
          aria-labelledby={`${chapter.id}-t`}
        >
          <div className={cx('lp-frame lp-split', i % 2 === 1 && 'lp-flip')}>
            <div className="lp-chap">
              <span className="lp-kick">
                <span className="lp-num">{chapter.time}</span>
                <i aria-hidden="true" />
                {f(`${chapter.key}.eyebrow`)}
              </span>
              <h2 className="lp-h2" id={`${chapter.id}-t`}>
                <TwoTone
                  lead={f(`${chapter.key}.lead`)}
                  tail={f(`${chapter.key}.tail`)}
                  flip={chapter.key === 'copilot'}
                />
              </h2>
              <p className="lp-lede">{f(`${chapter.key}.body`)}</p>
              <ul className="lp-ticks">
                {POINTS.map((key) => (
                  <li key={key}>
                    <Icon name="check" />
                    {f(`${chapter.key}.points.${key}`)}
                  </li>
                ))}
              </ul>
            </div>
            {OBJECTS[chapter.key]}
          </div>
        </section>
      ))}

      {/* Saved work */}
      <section className="lp-sec" aria-labelledby="lp-lib-t">
        <div className="lp-frame lp-split">
          <div className="lp-chap">
            <span className="lp-kick">{f('library.eyebrow')}</span>
            <h2 className="lp-h2" id="lp-lib-t">
              <TwoTone lead={f('library.lead')} tail={f('library.tail')} />
            </h2>
            <p className="lp-lede">{f('library.body')}</p>
            <ul className="lp-ticks">
              {POINTS.map((key) => (
                <li key={key}>
                  <Icon name="check" />
                  {f(`library.points.${key}`)}
                </li>
              ))}
            </ul>
          </div>
          <LibraryStage />
        </div>
      </section>

      {/* The teacher decides */}
      <section className="lp-sec lp-mist" aria-labelledby="lp-hon-t">
        <div className="lp-frame lp-split lp-split-top">
          <div>
            <span className="lp-kick">{f('honest.eyebrow')}</span>
            <h2 className="lp-h2" id="lp-hon-t">
              {t.rich('pages.product.honest', soft)}
            </h2>
            <p className="lp-lede">{f('honest.body')}</p>
          </div>
          <ul className="lp-vows lp-vows-cards">
            {VOWS.map(({ key, icon }) => (
              <li key={key}>
                <span className="lp-vi" aria-hidden="true">
                  <Icon name={icon} />
                </span>
                <div>
                  <p className="lp-vow-t">{home(`control.items.${key}.name`)}</p>
                  <p className="lp-vow-d">{home(`control.items.${key}.text`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <LessonClosing />
    </>
  )
}
