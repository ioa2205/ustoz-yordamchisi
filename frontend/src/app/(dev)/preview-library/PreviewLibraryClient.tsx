'use client'

import { useState } from 'react'
import {
  LibraryContent,
  type LibraryRow,
  type LibraryStatus,
  type LibraryTab,
} from '@/features/library/LibraryContent'
import { type ContentFilterValue as ContentFiltersValue } from '@/features/_shared/content-list/ContentToolbar'

const MOCK: LibraryRow[] = [
  { id: 'l1', type: 'LESSON_PLAN', title: 'Quadratic equations — guided practice', subject: 'Mathematics', gradeLevel: 'Grade 9', tags: ['algebra', 'practice'], updatedAt: daysAgo(1), isFavorite: true },
  { id: 'r1', type: 'RESOURCE', title: 'Triangle congruence worksheet', subject: 'Mathematics', gradeLevel: 'Grade 10', tags: ['geometry'], updatedAt: daysAgo(2) },
  { id: 'p1', type: 'PRESENTATION', title: 'Introduction to functions', subject: 'Mathematics', gradeLevel: 'Grade 9', tags: ['functions'], updatedAt: daysAgo(3) },
  { id: 'q1', type: 'QUIZ', title: 'Unit 3 review quiz', subject: 'Mathematics', gradeLevel: 'Grade 9', updatedAt: daysAgo(4), isFavorite: true },
  { id: 'l2', type: 'LESSON_PLAN', title: 'Cells and their organelles', subject: 'Biology', gradeLevel: 'Grade 8', tags: ['cells'], updatedAt: daysAgo(5) },
  { id: 'r2', type: 'RESOURCE', title: 'Periodic table reading guide', subject: 'Chemistry', gradeLevel: 'Grade 11', updatedAt: daysAgo(6) },
  { id: 'p2', type: 'PRESENTATION', title: 'The water cycle', subject: 'Geography', gradeLevel: 'Grade 7', tags: ['climate', 'earth'], updatedAt: daysAgo(8) },
  { id: 'q2', type: 'QUIZ', title: 'Verb tenses — quick check', subject: 'English', gradeLevel: 'Grade 6', updatedAt: daysAgo(10) },
]

function daysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString()
}

export function PreviewLibraryClient({ state }: { state: string }) {
  const [filters, setFilters] = useState<ContentFiltersValue>({ q: '', subject: '', gradeLevel: '' })
  const [tab, setTab] = useState<LibraryTab>('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [items, setItems] = useState<LibraryRow[]>(MOCK)

  const status: LibraryStatus = state === 'loading' ? 'loading' : state === 'error' ? 'error' : 'ready'
  const visible =
    state === 'empty'
      ? []
      : state === 'noresults'
        ? []
        : items

  // For the no-results scenario, force an active filter so the right empty
  // state renders.
  const effFilters = state === 'noresults' ? { ...filters, q: 'xyzzy' } : filters

  const toggleFavorite = (item: LibraryRow) =>
    setItems((prev) =>
      prev.map((it) => (it.id === item.id ? { ...it, isFavorite: !it.isFavorite } : it)),
    )

  return (
    <LibraryContent
      status={status}
      items={visible}
      filters={effFilters}
      onFiltersChange={setFilters}
      tab={tab}
      onTabChange={setTab}
      favoritesOnly={favoritesOnly}
      onFavoritesOnlyChange={setFavoritesOnly}
      hasNextPage={state === 'loaded'}
      isFetchingNextPage={false}
      onLoadMore={() => undefined}
      onRetry={() => undefined}
      onFavoriteToggle={toggleFavorite}
    />
  )
}
