'use client'

import { useCallback, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useConfirm } from '@/components/desk/ConfirmProvider'
import { useFavoriteToggle } from '@/features/library/hooks'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import type { ContentRowItem } from './ContentRows'
import type { ContentFilterValue } from './ContentToolbar'
import type { ContentType } from './content-types'

/** Search + subject + grade, with the search debounced for the server. */
export function useContentFilters() {
  const [filters, setFilters] = useState<ContentFilterValue>({ q: '', subject: '', gradeLevel: '' })
  const q = useDebouncedValue(filters.q.trim(), 250)
  const params = useMemo(
    () => ({
      q: q || undefined,
      subject: filters.subject || undefined,
      gradeLevel: filters.gradeLevel || undefined,
    }),
    [q, filters.subject, filters.gradeLevel],
  )
  return { filters, setFilters, params }
}

/** The star and the (confirmed) delete every content row offers. */
export function useContentRowActions(type: ContentType, remove: (id: string) => void) {
  const favorite = useFavoriteToggle()
  const confirm = useConfirm()
  const tc = useTranslations('content.common')

  const onFavorite = useCallback(
    (item: ContentRowItem) =>
      favorite.mutate({ type, itemId: item.id, current: Boolean(item.isFavorite) }),
    [favorite, type],
  )

  const onDelete = useCallback(
    async (item: ContentRowItem) => {
      const ok = await confirm({
        title: tc('deleteTitle', { title: item.title }),
        body: tc('deleteBody'),
        confirmLabel: tc('deleteConfirm'),
        cancelLabel: tc('deleteCancel'),
      })
      // A failure toasts from the query cache, in plain words.
      if (ok) remove(item.id)
    },
    [confirm, remove, tc],
  )

  return { onFavorite, onDelete }
}

export function statusOf(query: { isLoading: boolean; isError: boolean }): 'loading' | 'error' | 'ready' {
  if (query.isLoading) return 'loading'
  if (query.isError) return 'error'
  return 'ready'
}
