'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import type { LibrarySummary } from '@app/zod-schemas/library'
import { useConfirm } from '@/components/desk'
import {
  PREVIEW_LIBRARY_ITEMS,
  PREVIEW_MORE_ITEMS,
  PREVIEW_SUBJECTS,
  type LibraryPreviewState,
} from '@/surfaces/library/fixtures'
import { libraryTypeFromKind, type ShelfKindFilter } from '@/surfaces/library/library-model'
import { LibraryContent } from '@/surfaces/library/LibraryContent'

export function LibraryPreview({ state }: { state: LibraryPreviewState }) {
  const confirm = useConfirm()
  const tc = useTranslations('content.common')

  const [kind, setKind] = useState<ShelfKindFilter>(() => {
    if (state === 'filtered') return 'quiz'
    if (state === 'no-matches') return 'slides'
    return 'all'
  })
  const [q, setQ] = useState(() => {
    if (state === 'filtered') return 'alg'
    if (state === 'no-matches') return 'trig'
    return ''
  })
  const [subject, setSubject] = useState('')
  const [gradeLevel, setGradeLevel] = useState('')
  const [fav, setFav] = useState(false)
  const [items, setItems] = useState<LibrarySummary[]>(() =>
    state === 'empty' || state === 'loading' ? [] : PREVIEW_LIBRARY_ITEMS,
  )
  const [hasMore, setHasMore] = useState(state === 'default')

  const filtered = useMemo(() => {
    const typeFilter = kind === 'all' ? undefined : libraryTypeFromKind(kind)
    const needle = q.trim().toLowerCase()
    return items.filter((item) => {
      if (typeFilter && item.type !== typeFilter) return false
      if (fav && !item.isFavorite) return false
      if (subject && item.subject !== subject) return false
      if (gradeLevel && item.gradeLevel !== gradeLevel) return false
      if (needle) {
        const haystack = `${item.title} ${item.subject}`.toLowerCase()
        if (!haystack.includes(needle)) return false
      }
      return true
    })
  }, [fav, gradeLevel, items, kind, q, subject])

  const handleToggleFavorite = (target: LibrarySummary) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === target.id && item.type === target.type
          ? { ...item, isFavorite: !item.isFavorite }
          : item,
      ),
    )
  }

  const handleDelete = async (target: LibrarySummary) => {
    const ok = await confirm({
      title: tc('deleteTitle', { title: target.title }),
      body: tc('deleteBody'),
      confirmLabel: tc('deleteConfirm'),
      cancelLabel: tc('deleteCancel'),
    })
    if (!ok) return
    setItems((prev) =>
      prev.filter((item) => !(item.id === target.id && item.type === target.type)),
    )
  }

  const handleLoadMore = () => {
    if (!hasMore) return
    setItems((prev) => [...prev, ...PREVIEW_MORE_ITEMS])
    setHasMore(false)
  }

  const handleClearFilters = () => {
    setKind('all')
    setQ('')
    setSubject('')
    setGradeLevel('')
    setFav(false)
  }

  return (
    <LibraryContent
      status={state === 'loading' ? 'loading' : 'ready'}
      items={filtered}
      kind={kind}
      onKindChange={setKind}
      q={q}
      onQChange={setQ}
      subject={subject}
      onSubjectChange={setSubject}
      subjects={PREVIEW_SUBJECTS}
      gradeLevel={gradeLevel}
      onGradeLevelChange={setGradeLevel}
      fav={fav}
      onFavChange={setFav}
      hasNextPage={hasMore && state === 'default' && kind === 'all' && !q.trim() && !fav && !subject && !gradeLevel}
      isFetchingNextPage={false}
      onLoadMore={handleLoadMore}
      onRetry={() => {}}
      onToggleFavorite={handleToggleFavorite}
      onDelete={(item) => void handleDelete(item)}
      onCreate={() => {}}
      onClearFilters={handleClearFilters}
    />
  )
}
