'use client'

import { useMemo, useState } from 'react'
import {
  useLibrary,
  useFavoriteToggle,
  type LibraryItemType,
  type UseLibraryParams,
} from './hooks'
import {
  LibraryContent,
  type LibraryRow,
  type LibraryStatus,
  type LibraryTab,
} from './LibraryContent'
import { type ContentFiltersValue } from '@/features/_shared/ContentFilters'
import { getFromCacheList } from '@/features/_shared/format'

/**
 * Library data layer (Phase 5). Owns the controlled filter state + the TanStack
 * Query infinite list (same query keys, same cursor pagination as before — see
 * plan.md §3) and hands a fully-resolved view-model to {@link LibraryContent}.
 */
export function LibraryListView() {
  const [filters, setFilters] = useState<ContentFiltersValue>({
    q: '',
    subject: '',
    gradeLevel: '',
  })
  const [tab, setTab] = useState<LibraryTab>('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)

  const params: UseLibraryParams = useMemo(
    () => ({
      q: filters.q || undefined,
      subject: filters.subject || undefined,
      gradeLevel: filters.gradeLevel || undefined,
      type: tab === 'all' ? undefined : (tab as LibraryItemType),
      favoritesOnly: favoritesOnly || undefined,
    }),
    [filters, tab, favoritesOnly],
  )

  const query = useLibrary(params)
  const favorite = useFavoriteToggle()

  const items = useMemo(
    () => getFromCacheList<LibraryRow>(query.data?.pages),
    [query.data],
  )

  const status: LibraryStatus = query.isLoading
    ? 'loading'
    : query.isError
      ? 'error'
      : 'ready'

  return (
    <LibraryContent
      status={status}
      items={items}
      filters={filters}
      onFiltersChange={setFilters}
      tab={tab}
      onTabChange={setTab}
      favoritesOnly={favoritesOnly}
      onFavoritesOnlyChange={setFavoritesOnly}
      hasNextPage={query.hasNextPage}
      isFetchingNextPage={query.isFetchingNextPage}
      onLoadMore={() => query.fetchNextPage()}
      onRetry={() => query.refetch()}
      onFavoriteToggle={(item) =>
        favorite.mutate({
          type: item.type,
          itemId: item.id,
          current: Boolean(item.isFavorite),
        })
      }
    />
  )
}
