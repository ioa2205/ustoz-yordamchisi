import type { Metadata } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { HeadlineWords, Icon, soft, vars, type IconName } from '@/components/landing/kit'
import { Play } from '@/components/landing/Play'
import { MorningLight } from '@/components/landing/SunLight'
import { LessonClosing } from '@/components/landing/Closing'
import { FaqList } from '@/components/landing/FaqList'
import { HeroStage } from '@/components/landing/HeroStage'
import { Versus } from '@/components/landing/Versus'
import { OutputFan } from '@/components/landing/OutputFan'
import { Continuity } from '@/components/landing/Continuity'
import { Register } from '@/components/landing/Register'
import { DraftSwitch } from '@/components/landing/DraftSwitch'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('home')
}

const TRUST = ['curriculum', 'languages', 'editable', 'ownership'] as const
const VOWS: { key: 'edit' | 'privacy' | 'languages'; icon: IconName }[] = [
  { key: 'edit', icon: 'edit' },
  { key: 'privacy', icon: 'shield' },
  { key: 'languages', icon: 'globe' },
]
const ROLES: { key: 'teacher' | 'head' | 'admin'; icon: IconName }[] = [
  { key: 'teacher', icon: 'book' },
  { key: 'head', icon: 'layers' },
  { key: 'admin', icon: 'school' },
]
const FAQ = ['curriculum', 'uzbek', 'data', 'devices', 'cost'] as const

export default async function HomePage() {
  const t = await getTranslations('landing')
  const site = await getTranslations('site')
  const home = await getTranslations('site.home')

  return (
    <>
      {/* Hero: product objects on a shaded wall, morning light */}
      <section className="lp-hero" aria-labelledby="lp-hero-t">
        <MorningLight />
        <div className="lp-frame lp-hero-in">
          <div className="lp-hero-copy">
            <h1 className="lp-h1" id="lp-hero-t">
              <HeadlineWords text={t('hero.title')} />
            </h1>
            <p className="lp-lede">{t('hero.body')}</p>
            <div className="lp-actions">
              <Link href="/register" className="lp-btn lp-btn-ink">
                {t('hero.primary')}
              </Link>
              <Link href="#how" className="lp-btn lp-btn-soft">
                {t('hero.secondary')}
                <Icon name="arrow" className="lp-arr" />
              </Link>
            </div>
            <p className="lp-fine">{t('hero.note')}</p>
            <ul className="lp-facts">
              {TRUST.map((key) => (
                <li key={key}>
                  <Icon name="check" />
                  {site(`trust.${key}`)}
                </li>
              ))}
            </ul>
          </div>
          <HeroStage />
        </div>
      </section>

      {/* The same request, two answers */}
      <section className="lp-sec" id="how" aria-labelledby="lp-vs-t">
        <div className="lp-frame">
          <div className="lp-head">
            <h2 className="lp-h2" id="lp-vs-t">
              {t.rich('vs.title', soft)}
            </h2>
            <p className="lp-lede">{t('vs.body')}</p>
          </div>
          <Versus />
        </div>
      </section>

      {/* One topic, four outputs */}
      <section className="lp-sec lp-mist" aria-labelledby="lp-kit-t">
        <div className="lp-frame">
          <div className="lp-head-split">
            <h2 className="lp-h2" id="lp-kit-t">
              {t.rich('fan.title', soft)}
            </h2>
            <p className="lp-lede">{t('fan.body')}</p>
          </div>
          <OutputFan />
        </div>
      </section>

      {/* Friday to Monday */}
      <section className="lp-sec" aria-labelledby="lp-loop-t">
        <div className="lp-frame">
          <div className="lp-head-split">
            <h2 className="lp-h2" id="lp-loop-t">
              {t.rich('loop.title', soft)}
            </h2>
            <p className="lp-lede">{t('loop.body')}</p>
          </div>
          <Continuity />
        </div>
      </section>

      {/* Results: a register you can act on */}
      <section className="lp-sec lp-mist" aria-labelledby="lp-res-t">
        <div className="lp-frame lp-split">
          <div>
            <h2 className="lp-h2" id="lp-res-t">
              {t.rich('results.title', soft)}
            </h2>
            <p className="lp-lede">{t('results.body')}</p>
          </div>
          <Register />
        </div>
      </section>

      {/* Control: the teacher decides */}
      <section className="lp-sec" aria-labelledby="lp-ctl-t">
        <div className="lp-frame lp-split lp-split-rev">
          <DraftSwitch />
          <div>
            <h2 className="lp-h2" id="lp-ctl-t">
              {t.rich('control.title', soft)}
            </h2>
            <p className="lp-lede">{t('control.body')}</p>
            <ul className="lp-vows">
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
        </div>
      </section>

      {/* Schools: the one dark surface */}
      <section className="lp-night" id="schools" aria-labelledby="lp-sch-t">
        <div className="lp-frame lp-split">
          <div>
            <span className="lp-eyebrow">{site('nav.schools')}</span>
            <h2 className="lp-h2" id="lp-sch-t">
              {t('schools.title')}
            </h2>
            <p className="lp-lede">{t('schools.body')}</p>
            <div className="lp-actions">
              <Link href="/for-schools" className="lp-btn lp-btn-white">
                {t('schools.primary')}
                <Icon name="arrow" className="lp-arr" />
              </Link>
              <Link href="/contact" className="lp-btn lp-btn-dim">
                {t('schools.secondary')}
              </Link>
            </div>
          </div>
          <Play className="lp-roles-wrap">
            <p className="lp-roles-t">{t('schools.rolesTitle')}</p>
            <ul className="lp-roles">
              {ROLES.map(({ key, icon }, i) => (
                <li key={key} className="lp-role" style={vars({ '--d': `${i * 100}ms` })}>
                  <span className="lp-ri">
                    <Icon name={icon} />
                  </span>
                  <div>
                    <p className="lp-role-t">{site(`schools.roles.${key}.name`)}</p>
                    <p className="lp-role-d">{site(`schools.roles.${key}.scope`)}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="lp-sep">
              <Icon name="lock" />
              {t('schools.separate')}
            </p>
          </Play>
        </div>
      </section>

      {/* Questions */}
      <section className="lp-sec" aria-labelledby="lp-faq-t">
        <div className="lp-frame lp-split lp-split-top">
          <div>
            <h2 className="lp-h2" id="lp-faq-t">
              {home('faq.lead')} <span className="lp-soft">{home('faq.tail')}</span>
            </h2>
            <p className="lp-lede">
              {site('faq.body')}{' '}
              <Link href="/contact" className="lp-link-t">
                {site('faq.contactLink')}
              </Link>
            </p>
          </div>
          <FaqList
            items={FAQ.map((key) => ({
              q: home(`faq.items.${key}.q`),
              a: home(`faq.items.${key}.a`),
            }))}
          />
        </div>
      </section>

      {/* Closing: the same wall, evening light */}
      <LessonClosing />
    </>
  )
}
