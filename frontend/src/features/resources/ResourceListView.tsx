'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Select } from '@/components/ua'
import { getFromCacheList } from '@/features/_shared/format'
import { ContentIndexView } from '@/features/_shared/content-list/ContentIndexView'
import type { ContentRowItem } from '@/features/_shared/content-list/ContentRows'
import { statusOf, useContentFilters, useContentRowActions } from '@/features/_shared/content-list/useContentList'
import { useDeleteResource, useResources, type UseResourcesParams } from './hooks'
import { routes } from '@/lib/routes'

interface ResourceRow {
  id: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  kind?: string | null
  updatedAt?: string | null
  isFavorite?: boolean
}

const KINDS = ['WORKSHEET', 'EXERCISES', 'READING', 'STUDY_GUIDE'] as const
type Kind = (typeof KINDS)[number]

export function ResourceListView() {
  const t = useTranslations('content.resources')
  const tc = useTranslations('content.common')
  const { filters, setFilters, params } = useContentFilters()
  const [kind, setKind] = useState<Kind | ''>('')
  const query = useResources({ ...params, kind: (kind || undefined) as UseResourcesParams['kind'] })
  const remove = useDeleteResource()
  const { onFavorite, onDelete } = useContentRowActions('RESOURCE', (id) => remove.mutate(id))

  const items = useMemo<ContentRowItem[]>(
    () =>
      getFromCacheList<ResourceRow>(query.data?.pages).map((row) => ({
        id: row.id,
        type: 'RESOURCE',
        href: routes.doc('handout', row.id),
        title: row.title || tc('untitled'),
        subject: row.subject,
        grade: row.gradeLevel ? tc('gradeOption', { grade: row.gradeLevel }) : null,
        extra: row.kind && (KINDS as readonly string[]).includes(row.kind) ? t(`kind${row.kind as Kind}`) : null,
        updatedAt: row.updatedAt,
        isFavorite: row.isFavorite,
      })),
    [query.data, t, tc],
  )

  return (
    <ContentIndexView
      ns="resources"
      type="RESOURCE"
      filters={filters}
      onFiltersChange={setFilters}
      extraFilter={
        <Select aria-label={tc('kindFilter')} value={kind} onChange={(e) => setKind(e.target.value as Kind | '')}>
          <option value="">{tc('kindAll')}</option>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`kind${k}`)}
            </option>
          ))}
        </Select>
      }
      extraActive={Boolean(kind)}
      onClearExtra={() => setKind('')}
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
