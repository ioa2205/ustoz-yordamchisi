'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { SearchBox, Select } from '@/components/ua'
import { GRADES } from './content-types'
import { useSubjectOptions } from './useSubjectOptions'

export interface ContentFilterValue {
  q: string
  subject: string
  gradeLevel: string
}

/**
 * Search plus the two filters every content list shares — subject (from the
 * teacher's own classes) and grade — and room for a list's own (language,
 * material kind). Native selects: a phone shows its own picker.
 */
export function ContentToolbar({
  value,
  onChange,
  extra,
}: {
  value: ContentFilterValue
  onChange: (next: ContentFilterValue) => void
  extra?: ReactNode
}) {
  const t = useTranslations('content.common')
  const tg = useTranslations('common')
  const subjects = useSubjectOptions(value.subject)

  return (
    <div className="ua-toolbar ua-in">
      <SearchBox
        value={value.q}
        onChange={(q) => onChange({ ...value, q })}
        placeholder={t('searchPlaceholder')}
        clearLabel={tg('clearSearch')}
      />
      {subjects.length > 0 ? (
        <Select
          aria-label={t('subjectFilter')}
          value={value.subject}
          onChange={(event) => onChange({ ...value, subject: event.target.value })}
        >
          <option value="">{t('subjectAll')}</option>
          {subjects.map((subject) => (
            <option key={subject} value={subject}>
              {subject}
            </option>
          ))}
        </Select>
      ) : null}
      <Select
        aria-label={t('gradeFilter')}
        value={value.gradeLevel}
        onChange={(event) => onChange({ ...value, gradeLevel: event.target.value })}
      >
        <option value="">{t('gradeAll')}</option>
        {GRADES.map((grade) => (
          <option key={grade} value={grade}>
            {t('gradeOption', { grade })}
          </option>
        ))}
      </Select>
      {extra}
    </div>
  )
}
