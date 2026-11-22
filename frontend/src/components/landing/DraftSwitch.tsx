'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Icon } from './kit'

/**
 * Sample draft shown in whichever language the visitor picks. It is content,
 * not interface text, so it lives here in all three languages; the controls
 * around it follow the page locale.
 */
const DRAFT = {
  uz: {
    kind: 'Qoralama · 9-A',
    title: 'Kvadrat tenglamalar',
    steps: ['Ko‘rgazmali model — 8 daqiqa', 'Yangi mavzu — 15 daqiqa', 'Uy vazifasi — darslik, 47-bet'],
    edited: ['Mustaqil ish — ', '12', '8', ' ta misol'],
  },
  ru: {
    kind: 'Черновик · 9-А',
    title: 'Квадратные уравнения',
    steps: ['Наглядная модель — 8 минут', 'Новая тема — 15 минут', 'Домашнее задание — учебник, стр. 47'],
    edited: ['Самостоятельная работа — ', '12', '8', ' примеров'],
  },
  en: {
    kind: 'Draft · 9-A',
    title: 'Quadratic equations',
    steps: ['Visual model — 8 minutes', 'New material — 15 minutes', 'Homework — textbook, p. 47'],
    edited: ['Independent work — ', '12', '8', ' problems'],
  },
} as const

type Lang = keyof typeof DRAFT
const LANGS: Lang[] = ['uz', 'ru', 'en']

/** An editable draft: one section mid-edit, with a language switch. */
export function DraftSwitch() {
  const locale = useLocale()
  const t = useTranslations('landing.control')
  const [lang, setLang] = useState<Lang>(LANGS.includes(locale as Lang) ? (locale as Lang) : 'uz')
  const draft = DRAFT[lang]
  const [pre, was, now, post] = draft.edited

  return (
    <div className="lp-draft">
      <div className="lp-draft-top">
        <span className="lp-draft-k" lang={lang}>
          {draft.kind}
        </span>
        <div className="lp-seg" role="group" aria-label={t('languageLabel')}>
          {LANGS.map((item) => (
            <button key={item} type="button" lang={item} aria-pressed={lang === item} onClick={() => setLang(item)}>
              {item.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="lp-draft-body" lang={lang} key={lang}>
        <p className="lp-plan-t">{draft.title}</p>
        <ol className="lp-dl">
          <li>{draft.steps[0]}</li>
          <li>{draft.steps[1]}</li>
          <li className="lp-edit">
            {pre}
            <del>{was}</del> <ins>{now}</ins>
            <span className="lp-caret" aria-hidden="true" />
            {post}
            <div className="lp-tools" aria-hidden="true">
              <span>
                <Icon name="edit" />
                {t('edit')}
              </span>
              <span>
                <Icon name="redo" />
                {t('regenerate')}
              </span>
              <span>{t('remove')}</span>
            </div>
          </li>
          <li>{draft.steps[2]}</li>
        </ol>
      </div>

      <div className="lp-draft-foot">
        <span className="lp-meta">{t('edited')}</span>
        <span className="lp-btn lp-btn-ink lp-btn-sm" aria-hidden="true">
          {t('save')}
        </span>
      </div>
    </div>
  )
}
