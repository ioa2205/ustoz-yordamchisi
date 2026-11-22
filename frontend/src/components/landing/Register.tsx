'use client'

import { useId, useState } from 'react'
import { useTranslations } from 'next-intl'
import { cx } from '@/lib/cx'
import { Spark, vars } from './kit'
import { Play } from './Play'

type Mark = 2 | 3 | 4 | 5
type Choice = 'a' | 'b' | 'c'

/** Sample class: `name` keys into `site.home.register.names`; flagged rows need another example. */
const ROWS: { name: string; present: boolean; mark: Mark; flag?: boolean }[] = [
  { name: 'a', present: true, mark: 5 },
  { name: 'b', present: true, mark: 3, flag: true },
  { name: 'c', present: false, mark: 4 },
  { name: 'd', present: true, mark: 2, flag: true },
  { name: 'e', present: true, mark: 5 },
  { name: 'f', present: true, mark: 3, flag: true },
  { name: 'g', present: true, mark: 4 },
  { name: 'h', present: true, mark: 3, flag: true },
]
const CHOICES: Choice[] = ['a', 'b', 'c']

/**
 * A class register you can act on: pick what to do next and Monday's plan
 * changes accordingly. The register reads as a real table for assistive tech.
 */
export function Register() {
  const t = useTranslations('landing')
  const reg = useTranslations('site.home.register')
  const [choice, setChoice] = useState<Choice>('a')
  const id = useId()

  return (
    <Play className="lp-reg" threshold={0.15}>
      <div className="lp-reg-top">
        <div>
          <b>{reg('title')}</b>
          <span className="lp-meta">{reg('kind')}</span>
        </div>
        <span className="lp-chip lp-c-sky">{t('results.chip')}</span>
      </div>

      <div className="lp-tbl" role="table" aria-label={reg('kind')}>
        <div className="lp-tr lp-th" role="row">
          <span role="columnheader">{t('results.student')}</span>
          <span role="columnheader">{t('results.friday')}</span>
          <span role="columnheader">{reg('check')}</span>
        </div>
        {ROWS.map(({ name, present, mark, flag }, i) => (
          <div key={name} className={cx('lp-tr', flag && 'lp-flag')} role="row">
            <span className="lp-nm" role="cell">
              <span>{reg(`names.${name}`)}</span>
            </span>
            <span className={cx('lp-pres', !present && 'lp-abs')} role="cell">
              {present ? t('results.present') : t('results.absent')}
            </span>
            <span role="cell">
              <span className={`lp-mk lp-m${mark}`} style={vars({ '--d': `${i * 50}ms` })}>
                {mark}
              </span>
            </span>
          </div>
        ))}
      </div>
      <p className="lp-more">
        {reg('more')} · <b>{t('need')}</b>
      </p>

      <div className="lp-decide">
        <p className="lp-decide-q" id={id}>
          {reg('decide')}
        </p>
        <div className="lp-choices" role="radiogroup" aria-labelledby={id}>
          {CHOICES.map((k) => (
            <label key={k}>
              <input
                type="radio"
                name={`${id}-next`}
                value={k}
                checked={choice === k}
                onChange={() => setChoice(k)}
              />
              {reg(`choices.${k}`)}
            </label>
          ))}
        </div>
        <p className="lp-outcome" aria-live="polite">
          <Spark />
          <span>
            {t('results.outcomeLead')} <b>{t(`results.outcomes.${choice}`)}</b>
          </span>
        </p>
      </div>
    </Play>
  )
}
