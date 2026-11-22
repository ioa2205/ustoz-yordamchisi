import type { Metadata } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { Icon, soft, vars } from '@/components/landing/kit'
import { Play } from '@/components/landing/Play'
import { HourLight } from '@/components/landing/SunLight'
import { PageHead, TwoTone } from '@/components/landing/PageHead'
import { Closing, FormCard } from '@/components/landing/Closing'
import {
  ASSURANCE,
  ROLES,
  ROLLOUT,
  SchoolWeekCard,
  SharedLibraryCard,
  VALUE,
} from '@/components/landing/schools'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('schools')
}

export default async function ForSchoolsPage() {
  const s = await getTranslations('site.schools')
  const t = await getTranslations('landing')
  const p = await getTranslations('landing.pages.schools')

  return (
    <>
      <PageHead
        id="lp-pg-t"
        light={<HourLight hour="noon" id="pn" />}
        eyebrow={s('eyebrow')}
        title={<TwoTone lead={s('lead')} tail={s('tail')} />}
        body={s('body')}
        actions={
          <>
            <Link href="/contact" className="lp-btn lp-btn-ink">
              {s('cta.primary')}
            </Link>
            <Link href="/pricing" className="lp-btn lp-btn-soft">
              {s('cta.secondary')}
              <Icon name="arrow" className="lp-arr" />
            </Link>
          </>
        }
        aside={<SchoolWeekCard />}
      />

      {/* What changes */}
      <section className="lp-sec" aria-labelledby="lp-val-t">
        <div className="lp-frame lp-split lp-split-top">
          <div>
            <span className="lp-kick">{s('value.eyebrow')}</span>
            <h2 className="lp-h2" id="lp-val-t">
              <TwoTone lead={s('value.lead')} tail={s('value.tail')} />
            </h2>
            <p className="lp-lede">{s('value.body')}</p>
          </div>
          <ul className="lp-tiles">
            {VALUE.map(({ key, icon }) => (
              <li key={key}>
                <span className="lp-vi" aria-hidden="true">
                  <Icon name={icon} />
                </span>
                <p className="lp-vow-t">{s(`value.items.${key}.name`)}</p>
                <p className="lp-vow-d">{s(`value.items.${key}.text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* One library */}
      <section className="lp-sec lp-mist" aria-labelledby="lp-slib-t">
        <div className="lp-frame">
          <div className="lp-head-split">
            <h2 className="lp-h2" id="lp-slib-t">
              {t.rich('pages.schools.libraryTitle', soft)}
            </h2>
            <p className="lp-lede">{s('library.caption')}</p>
          </div>
          <SharedLibraryCard />
        </div>
      </section>

      {/* Roles: the one dark surface */}
      <section className="lp-night" aria-labelledby="lp-rol-t">
        <div className="lp-frame">
          <div className="lp-head-split">
            <h2 className="lp-h2" id="lp-rol-t">
              {t.rich('pages.schools.rolesTitle', soft)}
            </h2>
            <p className="lp-lede">{p('rolesBody')}</p>
          </div>
          <Play as="ul" className="lp-roles lp-roles-row">
            {ROLES.map(({ key, icon }, i) => (
              <li key={key} className="lp-role" style={vars({ '--d': `${i * 100}ms` })}>
                <span className="lp-ri" aria-hidden="true">
                  <Icon name={icon} />
                </span>
                <div>
                  <p className="lp-role-t">{s(`roles.${key}.name`)}</p>
                  <p className="lp-role-d">{s(`roles.${key}.scope`)}</p>
                </div>
              </li>
            ))}
          </Play>
          <p className="lp-sep">
            <Icon name="lock" />
            {t('schools.separate')}
          </p>
        </div>
      </section>

      {/* Getting started */}
      <section className="lp-sec" aria-labelledby="lp-roll-t">
        <div className="lp-frame">
          <div className="lp-head-split">
            <div>
              <span className="lp-kick">{s('rollout.eyebrow')}</span>
              <h2 className="lp-h2" id="lp-roll-t">
                <TwoTone lead={s('rollout.lead')} tail={s('rollout.tail')} />
              </h2>
            </div>
            <p className="lp-lede">{s('rollout.note')}</p>
          </div>
          <Play as="ol" className="lp-track lp-rollout">
            {ROLLOUT.map((step, i) => (
              <li key={step} className="lp-stop">
                <span className="lp-step-n lp-num" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="lp-stop-t">{s(`rollout.steps.${step}.name`)}</span>
                <p className="lp-stop-d">{s(`rollout.steps.${step}.text`)}</p>
                {i < ROLLOUT.length - 1 ? (
                  <span className="lp-link" aria-hidden="true">
                    <svg viewBox="0 0 72 56">
                      <path d="M0 56C36 56 36 0 72 0" />
                    </svg>
                  </span>
                ) : null}
              </li>
            ))}
          </Play>
        </div>
      </section>

      {/* Data and terms */}
      <section className="lp-sec lp-mist" aria-labelledby="lp-asr-t">
        <div className="lp-frame lp-split lp-split-top">
          <div>
            <span className="lp-kick">{s('assurance.eyebrow')}</span>
            <h2 className="lp-h2" id="lp-asr-t">
              <TwoTone lead={s('assurance.lead')} tail={s('assurance.tail')} />
            </h2>
          </div>
          <ul className="lp-vows lp-vows-cards">
            {ASSURANCE.map(({ key, icon }) => (
              <li key={key}>
                <span className="lp-vi" aria-hidden="true">
                  <Icon name={icon} />
                </span>
                <div>
                  <p className="lp-vow-t">{s(`assurance.items.${key}.name`)}</p>
                  <p className="lp-vow-d">{s(`assurance.items.${key}.text`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Closing
        title={`${s('cta.lead')} ${s('cta.tail')}`}
        body={s('cta.body')}
        primary={{ href: '/contact', label: s('cta.primary') }}
        secondary={{ href: '/pricing', label: s('cta.secondary') }}
        card={
          <FormCard
            title={p('trial.card')}
            button={p('trial.send')}
            fields={[
              {
                label: p('trial.schoolLabel'),
                value: (
                  <span>
                    {p('trial.schoolValue')}
                    <span className="lp-caret" />
                  </span>
                ),
              },
              {
                label: p('trial.teachersLabel'),
                value: (
                  <>
                    {p('trial.teachersValue')}
                    <Icon name="chev" className="lp-field-chev" />
                  </>
                ),
              },
              { label: p('trial.startLabel'), value: p('trial.startValue') },
            ]}
          />
        }
      />
    </>
  )
}
