'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { getFromCacheList } from '@/features/_shared/format'
import { ContentIndexView } from '@/features/_shared/content-list/ContentIndexView'
import type { ContentRowItem } from '@/features/_shared/content-list/ContentRows'
import { statusOf, useContentFilters, useContentRowActions } from '@/features/_shared/content-list/useContentList'
import { useDeletePresentation, usePresentations } from './hooks'
import { routes } from '@/lib/routes'

interface PresentationRow {
  id: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  slideCount?: number
  slides?: unknown[]
  updatedAt?: string | null
  isFavorite?: boolean
}

export function PresentationListView() {
  const t = useTranslations('content.presentations')
  const tc = useTranslations('content.common')
  const { filters, setFilters, params } = useContentFilters()
  const query = usePresentations(params)
  const remove = useDeletePresentation()
  const { onFavorite, onDelete } = useContentRowActions('PRESENTATION', (id) => remove.mutate(id))

  const items = useMemo<ContentRowItem[]>(
    () =>
      getFromCacheList<PresentationRow>(query.data?.pages).map((row) => {
        const count = typeof row.slideCount === 'number' ? row.slideCount : Array.isArray(row.slides) ? row.slides.length : null
        return {
          id: row.id,
          type: 'PRESENTATION',
          href: routes.doc('slides', row.id),
          title: row.title || tc('untitled'),
          subject: row.subject,
          grade: row.gradeLevel ? tc('gradeOption', { grade: row.gradeLevel }) : null,
          extra: count === null ? null : t('slideCountValue', { count }),
          updatedAt: row.updatedAt,
          isFavorite: row.isFavorite,
        }
      }),
    [query.data, t, tc],
  )

  return (
    <ContentIndexView
      ns="presentations"
      type="PRESENTATION"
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
