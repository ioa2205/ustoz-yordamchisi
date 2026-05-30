'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  AppButton,
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  toast,
} from '@app/ui'
import { useQuizzes, useDeleteQuiz, type UseQuizzesParams } from './hooks'
import { useFavoriteToggle } from '@/features/library/hooks'
import { ContentFilters, type ContentFiltersValue } from '@/features/_shared/ContentFilters'
import { ContentCard } from '@/features/_shared/ContentCard'
import { getFromCacheList } from '@/features/_shared/format'

interface QuizRow {
  id: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  questions?: unknown[]
  tags?: string[]
  updatedAt?: string | null
  isFavorite?: boolean
}

export function QuizListView() {
  const t = useTranslations('content.quizzes')
  const tc = useTranslations('content.common')
  const [filters, setFilters] = useState<ContentFiltersValue>({
    q: '',
    subject: '',
    gradeLevel: '',
  })

  const params: UseQuizzesParams = useMemo(
    () => ({
      q: filters.q || undefined,
      subject: filters.subject || undefined,
      gradeLevel: filters.gradeLevel || undefined,
    }),
    [filters],
  )

  const query = useQuizzes(params)
  const del = useDeleteQuiz()
  const favorite = useFavoriteToggle()

  const items = useMemo(
    () => getFromCacheList<QuizRow>(query.data?.pages),
    [query.data],
  )

  return (
    <PageContainer>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <AppButton asChild>
            <Link href="/quizzes/new">
              <Plus className="size-4" />
              {t('newButton')}
            </Link>
          </AppButton>
        }
      />

      <ContentFilters value={filters} onChange={setFilters} />

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState title={tc('saveFailed')} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title={tc('noResultsTitle')}
          description={tc('noResultsBody')}
          action={
            <AppButton asChild>
              <Link href="/quizzes/new">
                <Plus className="size-4" />
                {t('newButton')}
              </Link>
            </AppButton>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <ContentCard
              key={item.id}
              href={`/quizzes/${item.id}`}
              title={item.title ?? tc('untitled')}
              subtitle={[item.subject, item.gradeLevel].filter(Boolean).join(' · ')}
              tags={item.tags}
              updatedAt={item.updatedAt}
              badge={
                Array.isArray(item.questions)
                  ? `${item.questions.length} Q`
                  : null
              }
              isFavorite={item.isFavorite}
              onFavoriteToggle={() =>
                favorite.mutate({
                  type: 'QUIZ',
                  itemId: item.id,
                  current: Boolean(item.isFavorite),
                })
              }
              onDelete={() => {
                if (typeof window !== 'undefined' && !window.confirm(tc('delete'))) return
                del.mutate(item.id, {
                  onError: (err) =>
                    toast.error(err instanceof Error ? err.message : tc('saveFailed')),
                })
              }}
            />
          ))}
        </div>
      )}

      {query.hasNextPage ? (
        <div className="flex justify-center pt-2">
          <AppButton
            variant="outline"
            onClick={() => query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
          >
            {query.isFetchingNextPage ? tc('loading') : tc('loadMore')}
          </AppButton>
        </div>
      ) : null}
    </PageContainer>
  )
}
