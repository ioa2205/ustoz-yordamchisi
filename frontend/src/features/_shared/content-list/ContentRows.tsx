'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { ExternalLink, MoreHorizontal, Star, Trash2 } from 'lucide-react'
import { Button, LoadingRows, Menu, MenuGap, MenuItem, MenuLink, Plate, Problem } from '@/components/ua'
import { useWhen } from '@/lib/use-when'
import { CONTENT_TYPES, type ContentType } from './content-types'

export interface ContentRowItem {
  id: string
  type: ContentType
  href: string
  title: string
  subject?: string | null | undefined
  /** Already formatted ("7-sinf"). */
  grade?: string | null | undefined
  /** The list's own column: the kind in the library, slides/questions/… per type. */
  extra?: string | null | undefined
  updatedAt?: string | null | undefined
  isFavorite?: boolean | undefined
}

export interface ContentRowsLabels {
  list: string
  colName: string
  colExtra: string
  colGrade: string
  colUpdated: string
  favorite: string
  unfavorite: string
  moreActions: string
  open: string
  delete: string
  loading: string
  loadMore: string
  errorTitle: string
  errorBody: string
  tryAgain: string
}

/**
 * The rows of a content list inside their sheet (concept 30): a star, the
 * kind's plate, the title with its subject, then kind · grade · updated in
 * columns. On a narrow sheet the columns fold into the line under the title.
 * No rules between rows — space and a hover fill.
 */
export function ContentRows({
  status,
  items,
  labels,
  onFavorite,
  onDelete,
  onRetry,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  empty,
}: {
  status: 'loading' | 'error' | 'ready'
  items: ContentRowItem[]
  labels: ContentRowsLabels
  onFavorite: (item: ContentRowItem) => void
  onDelete?: ((item: ContentRowItem) => void) | undefined
  onRetry: () => void
  hasNextPage?: boolean | undefined
  isFetchingNextPage?: boolean | undefined
  onLoadMore?: (() => void) | undefined
  /** Shown when the list is ready and has nothing to show. */
  empty: ReactNode
}) {
  const when = useWhen()
  const withMenu = Boolean(onDelete)

  if (status === 'loading') {
    return (
      <section className="ua-card ua-in" aria-busy="true">
        <LoadingRows rows={5} label={labels.loading} />
      </section>
    )
  }
  if (status === 'error') {
    return (
      <section className="ua-card ua-in">
        <Problem title={labels.errorTitle} body={labels.errorBody} retryLabel={labels.tryAgain} onRetry={onRetry} />
      </section>
    )
  }
  if (items.length === 0) return <>{empty}</>

  return (
    <section className="ua-card ua-in" aria-label={labels.list}>
      <div className="ua-list">
        <div className="ua-list-head ua-content-head" data-menu={withMenu ? '' : undefined} aria-hidden="true">
          <span />
          <span>{labels.colName}</span>
          <span>{labels.colExtra}</span>
          <span>{labels.colGrade}</span>
          <span>{labels.colUpdated}</span>
        </div>
        {items.map((item) => {
          const meta = CONTENT_TYPES[item.type]
          const Icon = meta.icon
          const updated = when(item.updatedAt)
          const narrow = [item.subject, item.extra, item.grade, updated].filter(Boolean).join(' · ')
          return (
            <div key={`${item.type}:${item.id}`} className="ua-row ua-content-row" data-menu={withMenu ? '' : undefined}>
              <button
                type="button"
                className="ua-fav"
                aria-pressed={Boolean(item.isFavorite)}
                aria-label={`${item.isFavorite ? labels.unfavorite : labels.favorite}: ${item.title}`}
                onClick={() => onFavorite(item)}
              >
                <Star size={18} aria-hidden="true" />
              </button>
              <div className="ua-row-main">
                <Plate kind={meta.kind}>
                  <Icon size={20} />
                </Plate>
                <div className="ua-row-text">
                  <Link href={item.href} className="ua-row-link ua-row-title">
                    {item.title}
                  </Link>
                  {item.subject ? <span className="ua-row-sub ua-cr-wide">{item.subject}</span> : null}
                  {narrow ? <span className="ua-row-sub ua-cr-narrow">{narrow}</span> : null}
                </div>
              </div>
              <span className="ua-row-cell ua-cr-col">{item.extra}</span>
              <span className="ua-row-cell ua-cr-col">{item.grade}</span>
              <span className="ua-row-cell ua-cr-col">{updated}</span>
              {withMenu ? (
                <div className="ua-row-end">
                  <Menu
                    trigger={
                      <button type="button" className="ua-icon" aria-label={`${labels.moreActions}: ${item.title}`}>
                        <MoreHorizontal size={18} aria-hidden="true" />
                      </button>
                    }
                  >
                    <MenuLink icon={<ExternalLink size={16} aria-hidden="true" />} href={item.href}>
                      {labels.open}
                    </MenuLink>
                    <MenuGap />
                    <MenuItem
                      tone="danger"
                      icon={<Trash2 size={16} aria-hidden="true" />}
                      onSelect={() => onDelete?.(item)}
                    >
                      {labels.delete}
                    </MenuItem>
                  </Menu>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
      {hasNextPage ? (
        <div className="ua-loadmore">
          <Button onClick={() => onLoadMore?.()} busy={isFetchingNextPage} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? labels.loading : labels.loadMore}
          </Button>
        </div>
      ) : null}
    </section>
  )
}
