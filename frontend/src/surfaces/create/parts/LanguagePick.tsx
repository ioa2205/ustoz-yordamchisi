'use client'

import { useTranslations } from 'next-intl'
import type { AiLanguage } from '@app/zod-schemas/ai'
import { Segmented } from '@/components/desk'

export function LanguagePick({
  value,
  onChange,
}: {
  value: AiLanguage
  onChange: (value: AiLanguage) => void
}) {
  const t = useTranslations('app.create.fields')

  return (
    <div className="yd-field">
      <span className="yd-label">{t('language')}</span>
      <Segmented
        label={t('language')}
        value={value}
        onChange={onChange}
        fill
        options={[
          { value: 'uz', label: t('languages.uz') },
          { value: 'ru', label: t('languages.ru') },
          { value: 'en', label: t('languages.en') },
        ]}
      />
    </div>
  )
}
