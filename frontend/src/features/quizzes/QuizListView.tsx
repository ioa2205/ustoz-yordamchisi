'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { getFromCacheList } from '@/features/_shared/format'
import { ContentIndexView } from '@/features/_shared/content-list/ContentIndexView'
import type { ContentRowItem } from '@/features/_shared/content-list/ContentRows'
import { statusOf, useContentFilters, useContentRowActions } from '@/features/_shared/content-list/useContentList'
import { useDeleteQuiz, useQuizzes } from './hooks'
import { routes } from '@/lib/routes'

interface QuizRow {
  id: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  questions?: unknown[]
  updatedAt?: string | null
  isFavorite?: boolean
}

export function QuizListView() {
  const t = useTranslations('content.quizzes')
  const tc = useTranslations('content.common')
  const { filters, setFilters, params } = useContentFilters()
  const query = useQuizzes(params)
  const remove = useDeleteQuiz()
  const { onFavorite, onDelete } = useContentRowActions('QUIZ', (id) => remove.mutate(id))

  const items = useMemo<ContentRowItem[]>(
    () =>
      getFromCacheList<QuizRow>(query.data?.pages).map((row) => ({
        id: row.id,
        type: 'QUIZ',
        href: routes.doc('quiz', row.id),
        title: row.title || tc('untitled'),
        subject: row.subject,
        grade: row.gradeLevel ? tc('gradeOption', { grade: row.gradeLevel }) : null,
        extra: Array.isArray(row.questions) ? t('questionCountValue', { count: row.questions.length }) : null,
        updatedAt: row.updatedAt,
        isFavorite: row.isFavorite,
      })),
    [query.data, t, tc],
  )

  return (
    <ContentIndexView
      ns="quizzes"
      type="QUIZ"
      filters={filters}
      onFiltersChange={setFilters}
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
