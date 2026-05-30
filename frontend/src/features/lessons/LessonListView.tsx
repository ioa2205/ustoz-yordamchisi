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
import { useLessons, useDeleteLesson, type UseLessonsParams } from './hooks'
import { useFavoriteToggle } from '@/features/library/hooks'
import { ContentFilters, type ContentFiltersValue } from '@/features/_shared/ContentFilters'
import { ContentCard } from '@/features/_shared/ContentCard'
import { getFromCacheList } from '@/features/_shared/format'

interface LessonRow {
  id: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  language?: string | null
  tags?: string[]
  updatedAt?: string | null
  isFavorite?: boolean
}

export function LessonListView() {
  const t = useTranslations('content.lessons')
  const tc = useTranslations('content.common')
  const [filters, setFilters] = useState<ContentFiltersValue>({
    q: '',
    subject: '',
    gradeLevel: '',
    language: '',
  })

  const params: UseLessonsParams = useMemo(
    () => ({
      q: filters.q || undefined,
      subject: filters.subject || undefined,
      gradeLevel: filters.gradeLevel || undefined,
      language: filters.language || undefined,
    }),
    [filters],
  )

  const query = useLessons(params)
  const deleteLesson = useDeleteLesson()
  const favorite = useFavoriteToggle()

  const items = useMemo(
    () => getFromCacheList<LessonRow>(query.data?.pages),
    [query.data],
  )

  return (
    <PageContainer>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <AppButton asChild>
            <Link href="/lessons/new">
              <Plus className="size-4" />
              {t('newButton')}
            </Link>
          </AppButton>
        }
      />

      <ContentFilters value={filters} onChange={setFilters} showLanguage />

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState
          title={tc('saveFailed')}
          onRetry={() => query.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={tc('noResultsTitle')}
          description={tc('noResultsBody')}
          action={
            <AppButton asChild>
              <Link href="/lessons/new">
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
              href={`/lessons/${item.id}`}
              title={item.title ?? tc('untitled')}
              subtitle={[item.subject, item.gradeLevel].filter(Boolean).join(' · ')}
              tags={item.tags}
              updatedAt={item.updatedAt}
              badge={item.language ? item.language.toUpperCase() : null}
              isFavorite={item.isFavorite}
              onFavoriteToggle={() =>
                favorite.mutate({
                  type: 'LESSON_PLAN',
                  itemId: item.id,
                  current: Boolean(item.isFavorite),
                })
              }
              onDelete={() => {
                if (typeof window !== 'undefined' && !window.confirm(t('deleteConfirmBody'))) {
                  return
                }
                deleteLesson.mutate(item.id, {
                  onError: (err) => {
                    toast.error(
                      err instanceof Error ? err.message : tc('saveFailed'),
                    )
                  },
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
