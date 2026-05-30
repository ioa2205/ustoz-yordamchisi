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
import {
  useResources,
  useDeleteResource,
  type UseResourcesParams,
} from './hooks'
import { useFavoriteToggle } from '@/features/library/hooks'
import { ContentFilters, type ContentFiltersValue } from '@/features/_shared/ContentFilters'
import { ContentCard } from '@/features/_shared/ContentCard'
import { getFromCacheList } from '@/features/_shared/format'

interface ResourceRow {
  id: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  kind?: string
  tags?: string[]
  updatedAt?: string | null
  isFavorite?: boolean
}

export function ResourceListView() {
  const t = useTranslations('content.resources')
  const tc = useTranslations('content.common')
  const [filters, setFilters] = useState<ContentFiltersValue>({
    q: '',
    subject: '',
    gradeLevel: '',
    kind: '',
  })

  const params: UseResourcesParams = useMemo(
    () => ({
      q: filters.q || undefined,
      subject: filters.subject || undefined,
      gradeLevel: filters.gradeLevel || undefined,
      kind: (filters.kind as UseResourcesParams['kind']) || undefined,
    }),
    [filters],
  )

  const query = useResources(params)
  const deleteResource = useDeleteResource()
  const favorite = useFavoriteToggle()

  const items = useMemo(
    () => getFromCacheList<ResourceRow>(query.data?.pages),
    [query.data],
  )

  return (
    <PageContainer>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <AppButton asChild>
            <Link href="/resources/new">
              <Plus className="size-4" />
              {t('newButton')}
            </Link>
          </AppButton>
        }
      />

      <ContentFilters value={filters} onChange={setFilters} showKind />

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
              <Link href="/resources/new">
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
              href={`/resources/${item.id}`}
              title={item.title ?? tc('untitled')}
              subtitle={[item.subject, item.gradeLevel].filter(Boolean).join(' · ')}
              tags={item.tags}
              updatedAt={item.updatedAt}
              badge={item.kind ? t(`kind${item.kind}` as 'kindWORKSHEET') : null}
              isFavorite={item.isFavorite}
              onFavoriteToggle={() =>
                favorite.mutate({
                  type: 'RESOURCE',
                  itemId: item.id,
                  current: Boolean(item.isFavorite),
                })
              }
              onDelete={() => {
                if (typeof window !== 'undefined' && !window.confirm(tc('delete'))) return
                deleteResource.mutate(item.id, {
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
