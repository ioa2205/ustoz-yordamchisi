'use client'

import { useMemo, useState } from 'react'
import { useLibrary, useFavoriteToggle, type UseLibraryParams } from './hooks'
import { LibraryContent, type LibraryRow, type LibraryTab } from './LibraryContent'
import { getFromCacheList } from '@/features/_shared/format'
import { useContentFilters, statusOf } from '@/features/_shared/content-list/useContentList'

/**
 * Library data layer. Owns the filters and the infinite list (same query
 * keys and cursor pagination as before) and hands resolved state to
 * {@link LibraryContent}.
 */
export function LibraryListView() {
  const { filters, setFilters, params: base } = useContentFilters()
  const [tab, setTab] = useState<LibraryTab>('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)

  const params: UseLibraryParams = useMemo(
    () => ({
      ...base,
      type: tab === 'all' ? undefined : tab,
      favoritesOnly: favoritesOnly || undefined,
    }),
    [base, tab, favoritesOnly],
  )

  const query = useLibrary(params)
  const favorite = useFavoriteToggle()
  const items = useMemo(() => getFromCacheList<LibraryRow>(query.data?.pages), [query.data])

  return (
    <LibraryContent
      status={statusOf(query)}
      items={items}
      filters={filters}
      onFiltersChange={setFilters}
      tab={tab}
      onTabChange={setTab}
      favoritesOnly={favoritesOnly}
      onFavoritesOnlyChange={setFavoritesOnly}
      hasNextPage={query.hasNextPage}
      isFetchingNextPage={query.isFetchingNextPage}
      onLoadMore={() => void query.fetchNextPage()}
      onRetry={() => void query.refetch()}
      onFavoriteToggle={(item) =>
        favorite.mutate({ type: item.type, itemId: item.id, current: Boolean(item.isFavorite) })
      }
    />
  )
}
