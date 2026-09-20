'use client'

import type { ReactNode } from 'react'
import { Plus, SearchX } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, Empty, LinkButton, PageHead, Plate } from '@/components/ua'
import { ContentRows, type ContentRowItem } from './ContentRows'
import { ContentToolbar, type ContentFilterValue } from './ContentToolbar'
import { CONTENT_TYPES, type ContentType } from './content-types'

export type ContentNamespace = 'lessons' | 'resources' | 'presentations' | 'quizzes'

/**
 * One kind of work (lesson plans, materials, presentations, quizzes) as a
 * page: the head with its one "new" action, search and filters, then the
 * list. The four pages differ only in their words and their own column.
 */
export function ContentIndexView({
  ns,
  type,
  filters,
  onFiltersChange,
  extraFilter,
  extraActive = false,
  onClearExtra,
  status,
  items,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onRetry,
  onFavorite,
  onDelete,
}: {
  ns: ContentNamespace
  type: ContentType
  filters: ContentFilterValue
  onFiltersChange: (next: ContentFilterValue) => void
  /** This list's own filter (language, material kind). */
  extraFilter?: ReactNode
  extraActive?: boolean
  onClearExtra?: (() => void) | undefined
  status: 'loading' | 'error' | 'ready'
  items: ContentRowItem[]
  hasNextPage?: boolean | undefined
  isFetchingNextPage?: boolean | undefined
  onLoadMore: () => void
  onRetry: () => void
  onFavorite: (item: ContentRowItem) => void
  onDelete: (item: ContentRowItem) => void
}) {
  const t = useTranslations(`content.${ns}`)
  const tc = useTranslations('content.common')
  const meta = CONTENT_TYPES[type]
  const Icon = meta.icon
  const filtering = Boolean(filters.q || filters.subject || filters.gradeLevel) || extraActive

  const newButton = (
    <LinkButton href={meta.newHref} tone="primary" icon={<Plus size={18} aria-hidden="true" />}>
      {t('newButton')}
    </LinkButton>
  )

  return (
    <div className="ua-page">
      <PageHead eyebrow={t('eyebrow')} title={t('title')} sub={t('description')} actions={newButton} />
      <ContentToolbar value={filters} onChange={onFiltersChange} extra={extraFilter} />
      <ContentRows
        status={status}
        items={items}
        labels={{
          list: t('title'),
          colName: tc('colName'),
          colExtra: t('extraColumn'),
          colGrade: tc('colGrade'),
          colUpdated: tc('colUpdated'),
          favorite: tc('favorite'),
          unfavorite: tc('unfavorite'),
          moreActions: tc('moreActions'),
          open: tc('open'),
          delete: tc('delete'),
          loading: tc('loading'),
          loadMore: tc('loadMore'),
          errorTitle: tc('errorTitle'),
          errorBody: tc('errorBody'),
          tryAgain: tc('tryAgain'),
        }}
        onFavorite={onFavorite}
        onDelete={onDelete}
        onRetry={onRetry}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
        empty={
          <section className="ua-card ua-in">
            {filtering ? (
              <Empty
                icon={<SearchX size={22} />}
                title={tc('noResultsTitle')}
                body={tc('noResultsBody')}
                action={
                  <Button
                    tone="text"
                    onClick={() => {
                      onFiltersChange({ q: '', subject: '', gradeLevel: '' })
                      onClearExtra?.()
                    }}
                  >
                    {tc('filtersClear')}
                  </Button>
                }
              />
            ) : (
              <Empty
                mark={
                  <Plate kind={meta.kind} size="lg">
                    <Icon size={24} />
                  </Plate>
                }
                title={t('emptyTitle')}
                body={t('emptyBody')}
                action={<div style={{ marginTop: 6 }}>{newButton}</div>}
              />
            )}
          </section>
        }
      />
    </div>
  )
}
