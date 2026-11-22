'use client'

import { useState, type FocusEvent } from 'react'
import { useTranslations } from 'next-intl'
import { Icon, LogoMark, Spark, vars, type IconName } from './kit'
import { Play } from './Play'

type ChipKey = 'roster' | 'lesson' | 'check' | 'note'

/** Each class detail and the plan steps it shaped. */
const CHIPS: { key: ChipKey; icon: IconName; uses: readonly string[] }[] = [
  { key: 'roster', icon: 'users', uses: ['s3'] },
  { key: 'lesson', icon: 'book', uses: ['s1', 's2'] },
  { key: 'check', icon: 'flag', uses: ['s1', 's4'] },
  { key: 'note', icon: 'note', uses: ['s1'] },
]
const STEPS = ['s1', 's2', 's3', 's4'] as const
const GENERIC = ['a', 'b', 'c'] as const

/** Keyboard focus previews a chip; a mouse click on it should not. */
function isKeyboardFocus(event: FocusEvent<HTMLElement>) {
  try {
    return event.currentTarget.matches(':focus-visible')
  } catch {
    return true
  }
}

/**
 * The same request, answered twice. The plan on the right is built from class
 * details; pointing at (or tabbing to) a detail lights the steps it shaped,
 * and clicking it keeps them lit.
 */
export function Versus() {
  const t = useTranslations('landing')
  const site = useTranslations('site')
  const [pinned, setPinned] = useState<ChipKey | null>(null)
  const [peek, setPeek] = useState<ChipKey | null>(null)
  const active = peek ?? pinned
  const hit = new Set(CHIPS.find((chip) => chip.key === active)?.uses ?? [])

  return (
    <Play className="lp-vs">
      <div className="lp-ask">
        <span className="lp-ask-l">{t('vs.askLabel')}</span>
        <b>{t('vs.ask')}</b>
        <span className="lp-send" aria-hidden="true">
          <Icon name="send" />
        </span>
      </div>

      <div className="lp-gen">
        <div className="lp-who">
          <span className="lp-gen-dot" aria-hidden="true" />
          {t('vs.genWho')}
        </div>
        <p className="lp-q">{t('vs.genQ')}</p>
        <ol>
          {GENERIC.map((k) => (
            <li key={k}>{t(`vs.genSteps.${k}`)}</li>
          ))}
        </ol>
      </div>

      <div className="lp-ours">
        <div className="lp-who">
          <LogoMark size={22} />
          {site('brand')}
        </div>
        <div className="lp-ctx" role="group" aria-label={t('vs.ctxLabel')}>
          {CHIPS.map(({ key, icon }, index) => (
            <button
              key={key}
              type="button"
              style={vars({ '--k': index })}
              aria-pressed={pinned === key}
              onPointerEnter={(event) => event.pointerType === 'mouse' && setPeek(key)}
              onPointerLeave={(event) => event.pointerType === 'mouse' && setPeek(null)}
              onFocus={(event) => isKeyboardFocus(event) && setPeek(key)}
              onBlur={() => setPeek(null)}
              onClick={() => setPinned((current) => (current === key ? null : key))}
            >
              <Icon name={icon} />
              {key === 'check' ? t('need') : t(`vs.chips.${key}`)}
            </button>
          ))}
        </div>
        <p className="lp-plan-t">{t('vs.planTitle')}</p>
        <ol className="lp-steps">
          {STEPS.map((id) => (
            <li key={id} data-hit={hit.has(id) ? '' : undefined}>
              <span className="lp-m lp-num">{t(`plan.steps.${id}.m`)}</span>
              <span className="lp-n">{id === 's3' ? t('vs.pairs') : t(`plan.steps.${id}.n`)}</span>
              {id === 's1' ? (
                <span className="lp-why">
                  <Spark />
                  {t('plan.why')}
                </span>
              ) : null}
            </li>
          ))}
        </ol>
        <p className="lp-hint">{t('vs.hint')}</p>
      </div>
    </Play>
  )
}
