'use client'

import { useId } from 'react'
import { useTranslations } from 'next-intl'
import { SearchBox, Select } from '@/components/desk/Field'
import { Switch } from '@/components/desk/Switch'
import { GRADES } from '@/features/_shared/content-list/content-types'

export function ShelfFilters({
  q,
  onQChange,
  subject,
  onSubjectChange,
  subjects,
  gradeLevel,
  onGradeLevelChange,
  fav,
  onFavChange,
}: {
  q: string
  onQChange: (next: string) => void
  subject: string
  onSubjectChange: (next: string) => void
  subjects: readonly string[]
  gradeLevel: string
  onGradeLevelChange: (next: string) => void
  fav: boolean
  onFavChange: (next: boolean) => void
}) {
  const t = useTranslations('app')
  const favId = useId()

  return (
    <div className="yd-shelf-filters" role="search" aria-label={t('library.filtersLabel')}>
      <SearchBox
        value={q}
        onChange={onQChange}
        placeholder={t('library.searchPlaceholder')}
        clearLabel={t('kit.clearSearch')}
        className="yd-shelf-search"
      />

      {subjects.length > 0 || subject ? (
        <Select
          aria-label={t('library.subjectFilter')}
          value={subject}
          onChange={(event) => onSubjectChange(event.target.value)}
          className="yd-shelf-select"
        >
          <option value="">{t('library.subjectAll')}</option>
          {subjects.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
      ) : null}

      <Select
        aria-label={t('library.gradeFilter')}
        value={gradeLevel}
        onChange={(event) => onGradeLevelChange(event.target.value)}
        className="yd-shelf-select"
      >
        <option value="">{t('library.gradeAll')}</option>
        {GRADES.map((grade) => (
          <option key={grade} value={grade}>
            {t('library.gradeOption', { grade })}
          </option>
        ))}
      </Select>

      <div className="yd-shelf-fav-toggle">
        <Switch id={favId} checked={fav} onCheckedChange={onFavChange} />
        <label htmlFor={favId} className="yd-shelf-fav-label">
          {t('library.favoritesOnly')}
        </label>
      </div>
    </div>
  )
}
