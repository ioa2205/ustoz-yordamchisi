'use client'

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { LibrarySummary } from '@app/zod-schemas/library'
import { useConfirm } from '@/components/desk/ConfirmProvider'
import { useSubjectOptions } from '@/features/_shared/content-list/useSubjectOptions'
import { getFromCacheList } from '@/features/_shared/format'
import {
  useDeleteLibraryItem,
  useFavoriteToggle,
  useLibrary,
  type UseLibraryParams,
} from '@/features/library/hooks'
import { routes } from '@/lib/routes'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { useUiStore } from '@/stores/ui-store'
import {
  libraryTypeFromKind,
  parseShelfQuery,
  shelfQueryToHref,
  type ShelfKindFilter,
  type ShelfQuery,
} from './library-model'
import { LibraryContent } from './LibraryContent'

export function LibraryView({ initialQuery }: { initialQuery?: ShelfQuery | undefined }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useTranslations('app.library')
  const tc = useTranslations('content.common')
  const confirm = useConfirm()
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen)

  const urlQuery = useMemo(() => parseShelfQuery(searchParams), [searchParams])
  const [searchInput, setSearchInput] = useState(() => initialQuery?.q ?? urlQuery.q)
  const lastPushedQRef = useRef(urlQuery.q)
  const debouncedSearch = useDebouncedValue(searchInput, 250)

  const [subject, setSubject] = useState('')
  const [gradeLevel, setGradeLevel] = useState('')
  const subjects = useSubjectOptions(subject)

  useEffect(() => {
    if (urlQuery.q !== lastPushedQRef.current) {
      lastPushedQRef.current = urlQuery.q
      setSearchInput(urlQuery.q)
    }
  }, [urlQuery.q])

  useEffect(() => {
    const trimmed = debouncedSearch.trim()
    if (trimmed === lastPushedQRef.current) return
    lastPushedQRef.current = trimmed
    router.replace(
      shelfQueryToHref({
        type: urlQuery.type,
        q: trimmed,
        fav: urlQuery.fav,
      }),
      { scroll: false },
    )
  }, [debouncedSearch, router, urlQuery.fav, urlQuery.type])

  const libraryParams = useMemo<UseLibraryParams>(
    () => ({
      q: urlQuery.q.trim() || undefined,
      type: libraryTypeFromKind(urlQuery.type),
      subject: subject || undefined,
      gradeLevel: gradeLevel || undefined,
      favoritesOnly: urlQuery.fav || undefined,
    }),
    [gradeLevel, subject, urlQuery.fav, urlQuery.q, urlQuery.type],
  )

  const query = useLibrary(libraryParams)
  const items = useMemo(
    () => getFromCacheList<LibrarySummary>(query.data?.pages),
    [query.data],
  )

  const favorite = useFavoriteToggle()
  const deleteItem = useDeleteLibraryItem()

  const handleKindChange = useCallback(
    (next: ShelfKindFilter) => {
      const trimmed = searchInput.trim()
      lastPushedQRef.current = trimmed
      router.replace(
        shelfQueryToHref({
          type: next === 'all' ? null : next,
          q: trimmed,
          fav: urlQuery.fav,
        }),
        { scroll: false },
      )
    },
    [router, searchInput, urlQuery.fav],
  )

  const handleFavChange = useCallback(
    (next: boolean) => {
      const trimmed = searchInput.trim()
      lastPushedQRef.current = trimmed
      router.replace(
        shelfQueryToHref({
          type: urlQuery.type,
          q: trimmed,
          fav: next,
        }),
        { scroll: false },
      )
    },
    [router, searchInput, urlQuery.type],
  )

  const handleClearFilters = useCallback(() => {
    setSearchInput('')
    setSubject('')
    setGradeLevel('')
    lastPushedQRef.current = ''
    router.replace(routes.library(), { scroll: false })
  }, [router])

  // Stable handlers and a deferred listing: typing in the search box doesn't
  // re-render the grid, and a page of results renders in short slices rather
  // than one long task (P15: total blocking time).
  const latest = useRef({ query, favorite, deleteItem, confirm, t, tc, setCommandPaletteOpen })
  latest.current = { query, favorite, deleteItem, confirm, t, tc, setCommandPaletteOpen }
  const handlers = useMemo(
    () => ({
      onLoadMore: () => void latest.current.query.fetchNextPage(),
      onRetry: () => void latest.current.query.refetch(),
      onToggleFavorite: (item: LibrarySummary) => {
        latest.current.favorite.mutate({
          type: item.type,
          itemId: item.id,
          current: Boolean(item.isFavorite),
        })
      },
      onDelete: async (item: LibrarySummary) => {
        const { confirm: confirmDialog, deleteItem: remove, t: tLib, tc: tCommon } = latest.current
        const title = item.title.trim() || tLib('untitled')
        const ok = await confirmDialog({
          title: tCommon('deleteTitle', { title }),
          body: tCommon('deleteBody'),
          confirmLabel: tCommon('deleteConfirm'),
          cancelLabel: tCommon('deleteCancel'),
        })
        if (ok) remove.mutate({ type: item.type, id: item.id })
      },
      onCreate: () => latest.current.setCommandPaletteOpen(true, '', 'create'),
    }),
    [],
  )
  const status: 'loading' | 'error' | 'ready' = query.isLoading
    ? 'loading'
    : query.isError
      ? 'error'
      : 'ready'
  const listing = useMemo(() => ({ status, items }), [status, items])
  const shown = useDeferredValue(listing)

  return (
    <LibraryContent
      status={shown.status}
      items={shown.items}
      kind={urlQuery.type ?? 'all'}
      onKindChange={handleKindChange}
      q={searchInput}
      onQChange={setSearchInput}
      subject={subject}
      onSubjectChange={setSubject}
      subjects={subjects}
      gradeLevel={gradeLevel}
      onGradeLevelChange={setGradeLevel}
      fav={urlQuery.fav}
      onFavChange={handleFavChange}
      hasNextPage={Boolean(query.hasNextPage)}
      isFetchingNextPage={query.isFetchingNextPage}
      onLoadMore={handlers.onLoadMore}
      onRetry={handlers.onRetry}
      onToggleFavorite={handlers.onToggleFavorite}
      onDelete={handlers.onDelete}
      onCreate={handlers.onCreate}
      onClearFilters={handleClearFilters}
    />
  )
}
