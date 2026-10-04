'use client'

import { useId } from 'react'
import { useTranslations } from 'next-intl'

export function DecisionChips() {
  const t = useTranslations('site.home.register')
  const id = useId()
  return (
    <div className="uyd-decide" role="radiogroup" aria-labelledby={id}>
      <span className="uyd-sheet-caps" id={id}>
        {t('decide')}
      </span>
      {(['a', 'b', 'c'] as const).map((key) => (
        <label className="uyd-chip" key={key}>
          <input type="radio" name={id} value={key} defaultChecked={key === 'a'} />
          <span>{t(`choices.${key}`)}</span>
        </label>
      ))}
    </div>
  )
}
