'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { LibrarySummary } from '@app/zod-schemas/library'
import type { ContentRowItem } from '@/features/_shared/content-list/ContentRows'
import { statusOf, useContentRowActions } from '@/features/_shared/content-list/useContentList'
import { useSubjectOptions } from '@/features/_shared/content-list/useSubjectOptions'
import { getFromCacheList } from '@/features/_shared/format'
import { useDeleteLesson } from '@/features/lessons/hooks'
import { useLibrary, type UseLibraryParams } from '@/features/library/hooks'
import { useDeletePresentation } from '@/features/presentations/hooks'
import { useDeleteQuiz } from '@/features/quizzes/hooks'
import { useDeleteResource } from '@/features/resources/hooks'
import { routes } from '@/lib/routes'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { useUiStore } from '@/stores/ui-store'
import {
  libraryTypeFromKind,
  parseShelfQuery,
  shelfItemHref,
  shelfQueryToHref,
  type ShelfKindFilter,
  type ShelfQuery,
} from './library-model'
import { LibraryContent } from './LibraryContent'

export function LibraryView({ initialQuery }: { initialQuery?: ShelfQuery | undefined }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useTranslations('app.library')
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

  const deleteLesson = useDeleteLesson()
  const deletePresentation = useDeletePresentation()
  const deleteQuiz = useDeleteQuiz()
  const deleteResource = useDeleteResource()

  const removeLesson = useCallback((id: string) => deleteLesson.mutate(id), [deleteLesson])
  const removePresentation = useCallback(
    (id: string) => deletePresentation.mutate(id),
    [deletePresentation],
  )
  const removeQuiz = useCallback((id: string) => deleteQuiz.mutate(id), [deleteQuiz])
  const removeResource = useCallback((id: string) => deleteResource.mutate(id), [deleteResource])

  const lessonActions = useContentRowActions('LESSON_PLAN', removeLesson)
  const presentationActions = useContentRowActions('PRESENTATION', removePresentation)
  const quizActions = useContentRowActions('QUIZ', removeQuiz)
  const resourceActions = useContentRowActions('RESOURCE', removeResource)

  const actionsByType = useMemo(
    () => ({
      LESSON_PLAN: lessonActions,
      PRESENTATION: presentationActions,
      QUIZ: quizActions,
      RESOURCE: resourceActions,
    }),
    [lessonActions, presentationActions, quizActions, resourceActions],
  )

  const toRowItem = useCallback(
    (item: LibrarySummary): ContentRowItem => ({
      id: item.id,
      type: item.type,
      href: shelfItemHref(item),
      title: item.title.trim() || t('untitled'),
      isFavorite: item.isFavorite,
    }),
    [t],
  )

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

  return (
    <LibraryContent
      status={statusOf(query)}
      items={items}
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
      onLoadMore={() => void query.fetchNextPage()}
      onRetry={() => void query.refetch()}
      onToggleFavorite={(item) => actionsByType[item.type].onFavorite(toRowItem(item))}
      onDelete={(item) => void actionsByType[item.type].onDelete(toRowItem(item))}
      onCreate={() => setCommandPaletteOpen(true, '', 'create')}
      onClearFilters={handleClearFilters}
    />
  )
}
