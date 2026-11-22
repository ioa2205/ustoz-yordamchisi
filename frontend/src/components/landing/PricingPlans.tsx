'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cx } from '@/lib/cx'
import { Icon } from './kit'

const PLANS = [
  { key: 'free', href: '/register' },
  { key: 'teacher', href: '/register' },
  { key: 'school', href: '/contact' },
] as const
type PlanKey = (typeof PLANS)[number]['key']
const FEATURES = ['a', 'b', 'c', 'd'] as const

/** "39 000 so‘m" → a large number and a small currency; words stay whole. */
function Price({ text }: { text: string }) {
  const match = /^([\d\s ]+)\s+(\S.*)$/.exec(text.trim())
  if (!match?.[1] || !match[2]) return <span className="lp-price-w">{text}</span>
  return (
    <>
      <span className="lp-price-n lp-num">{match[1].trim().replace(/\s/g, ' ')}</span>
      <span className="lp-price-c">{match[2]}</span>
    </>
  )
}

/**
 * The three plans. The question above them moves the spotlight: the plan that
 * fits is raised and gets the ink button. Without JS the Teacher plan is lit.
 */
export function PricingPlans() {
  const t = useTranslations('site.pricing')
  const p = useTranslations('landing.pages.pricing')
  const [picked, setPicked] = useState<PlanKey>('teacher')
  const qid = useId()

  return (
    <div className="lp-pricing">
      <div className="lp-pick">
        <p className="lp-pick-q" id={qid}>
          {p('pickLabel')}
        </p>
        <div className="lp-choices" role="radiogroup" aria-labelledby={qid}>
          {PLANS.map(({ key }) => (
            <label key={key}>
              <input
                type="radio"
                name={`${qid}-plan`}
                value={key}
                checked={picked === key}
                onChange={() => setPicked(key)}
              />
              {p(`picks.${key}`)}
            </label>
          ))}
        </div>
      </div>
      <ul className="lp-plans" aria-label={p('plansLabel')}>
        {PLANS.map(({ key, href }) => {
          const on = picked === key
          return (
            <li key={key} className="lp-pc" data-picked={on ? '' : undefined}>
              <div className="lp-pc-top">
                <h2 className="lp-pc-name">{t(`plans.${key}.name`)}</h2>
                <span className="lp-chip lp-c-sky lp-pc-fit" aria-hidden={!on}>
                  {p('fits')}
                </span>
              </div>
              <p className="lp-pc-note">{t(`plans.${key}.note`)}</p>
              <p className="lp-price">
                <Price text={t(`plans.${key}.price`)} />
              </p>
              <p className="lp-pc-unit">{t(`plans.${key}.unit`)}</p>
              <Link href={href} className={cx('lp-btn', on ? 'lp-btn-ink' : 'lp-btn-soft')}>
                {t(`plans.${key}.cta`)}
              </Link>
              <ul className="lp-pc-f">
                {FEATURES.map((f) => (
                  <li key={f}>
                    <Icon name="check" />
                    {t(`plans.${key}.features.${f}`)}
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
