'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Select } from '@/components/ua'
import { getFromCacheList } from '@/features/_shared/format'
import { ContentIndexView } from '@/features/_shared/content-list/ContentIndexView'
import type { ContentRowItem } from '@/features/_shared/content-list/ContentRows'
import { statusOf, useContentFilters, useContentRowActions } from '@/features/_shared/content-list/useContentList'
import { useDeleteLesson, useLessons } from './hooks'
import { routes } from '@/lib/routes'

interface LessonRow {
  id: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  language?: string | null
  updatedAt?: string | null
  isFavorite?: boolean
}

const LANGUAGES = ['uz', 'ru', 'en'] as const
const LANGUAGE_KEY = { uz: 'languageUzbek', ru: 'languageRussian', en: 'languageEnglish' } as const

export function LessonListView() {
  const tc = useTranslations('content.common')
  const { filters, setFilters, params } = useContentFilters()
  const [language, setLanguage] = useState('')
  const query = useLessons({ ...params, language: language || undefined })
  const remove = useDeleteLesson()
  const { onFavorite, onDelete } = useContentRowActions('LESSON_PLAN', (id) => remove.mutate(id))

  const items = useMemo<ContentRowItem[]>(
    () =>
      getFromCacheList<LessonRow>(query.data?.pages).map((row) => ({
        id: row.id,
        type: 'LESSON_PLAN',
        href: routes.doc('lesson', row.id),
        title: row.title || tc('untitled'),
        subject: row.subject,
        grade: row.gradeLevel ? tc('gradeOption', { grade: row.gradeLevel }) : null,
        extra:
          row.language && row.language in LANGUAGE_KEY
            ? tc(LANGUAGE_KEY[row.language as keyof typeof LANGUAGE_KEY])
            : null,
        updatedAt: row.updatedAt,
        isFavorite: row.isFavorite,
      })),
    [query.data, tc],
  )

  return (
    <ContentIndexView
      ns="lessons"
      type="LESSON_PLAN"
      filters={filters}
      onFiltersChange={setFilters}
      extraFilter={
        <Select aria-label={tc('languageFilter')} value={language} onChange={(e) => setLanguage(e.target.value)}>
          <option value="">{tc('languageAll')}</option>
          {LANGUAGES.map((code) => (
            <option key={code} value={code}>
              {tc(LANGUAGE_KEY[code])}
            </option>
          ))}
        </Select>
      }
      extraActive={Boolean(language)}
      onClearExtra={() => setLanguage('')}
      status={statusOf(query)}
      items={items}
      hasNextPage={query.hasNextPage}
      isFetchingNextPage={query.isFetchingNextPage}
      onLoadMore={() => void query.fetchNextPage()}
      onRetry={() => void query.refetch()}
      onFavorite={onFavorite}
      onDelete={(item) => void onDelete(item)}
    />
  )
}
