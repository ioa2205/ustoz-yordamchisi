'use client'

/**
 * Library (concept 30) — everything a teacher has made, in one list.
 *
 * Presentational: it receives resolved state (loading / error / ready) plus
 * controlled filters and renders the page. {@link LibraryListView} owns the
 * query; the dev `/preview-library` route feeds it fixtures. Cursor
 * pagination stays with the parent (`hasNextPage` / `onLoadMore`).
 */

import { ChevronDown, Plus, SearchX, Star } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, Empty, Menu, MenuLink, PageHead, Segmented } from '@/components/ua'
import { ContentRows, type ContentRowItem } from '@/features/_shared/content-list/ContentRows'
import { ContentStudio } from '@/features/_shared/content-list/ContentStudio'
import { ContentToolbar, type ContentFilterValue } from '@/features/_shared/content-list/ContentToolbar'
import { CONTENT_TYPES, CONTENT_TYPE_ORDER } from '@/features/_shared/content-list/content-types'
import { libraryItemHref } from './links'

export type LibraryItemType = 'LESSON_PLAN' | 'RESOURCE' | 'PRESENTATION' | 'QUIZ'
export type LibraryTab = 'all' | LibraryItemType
export type LibraryStatus = 'loading' | 'error' | 'ready'

export interface LibraryRow {
  id: string
  type: LibraryItemType
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  tags?: string[]
  updatedAt?: string | null
  isFavorite?: boolean
}

export interface LibraryContentProps {
  status: LibraryStatus
  items: LibraryRow[]
  filters: ContentFilterValue
  onFiltersChange: (next: ContentFilterValue) => void
  tab: LibraryTab
  onTabChange: (next: LibraryTab) => void
  favoritesOnly: boolean
  onFavoritesOnlyChange: (next: boolean) => void
  hasNextPage?: boolean | undefined
  isFetchingNextPage?: boolean | undefined
  onLoadMore?: (() => void) | undefined
  onFavoriteToggle: (item: LibraryRow) => void
  onRetry?: (() => void) | undefined
}

const TAB_KEYS: Record<LibraryTab, string> = {
  all: 'tabAll',
  LESSON_PLAN: 'tabLessons',
  RESOURCE: 'tabResources',
  PRESENTATION: 'tabPresentations',
  QUIZ: 'tabQuizzes',
}
const NEW_KEYS: Record<LibraryItemType, string> = {
  LESSON_PLAN: 'studioLessonTitle',
  RESOURCE: 'studioResourceTitle',
  PRESENTATION: 'studioPresentationTitle',
  QUIZ: 'studioQuizTitle',
}

export function LibraryContent({
  status,
  items,
  filters,
  onFiltersChange,
  tab,
  onTabChange,
  favoritesOnly,
  onFavoritesOnlyChange,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onFavoriteToggle,
  onRetry,
}: LibraryContentProps) {
  const t = useTranslations('content.library')
  const tc = useTranslations('content.common')

  const filtering = Boolean(filters.q || filters.subject || filters.gradeLevel) || tab !== 'all' || favoritesOnly

  const rows: ContentRowItem[] = items.map((item) => ({
    id: item.id,
    type: item.type,
    href: libraryItemHref(item.type, item.id) ?? '#',
    title: item.title || tc('untitled'),
    subject: item.subject,
    grade: item.gradeLevel ? tc('gradeOption', { grade: item.gradeLevel }) : null,
    extra: t(`type${item.type}`),
    updatedAt: item.updatedAt,
    isFavorite: item.isFavorite,
  }))
  const byKey = new Map(items.map((item) => [`${item.type}:${item.id}`, item]))

  const clearAll = () => {
    onFiltersChange({ q: '', subject: '', gradeLevel: '' })
    onTabChange('all')
    onFavoritesOnlyChange(false)
  }

  return (
    <div className="ua-page">
      <PageHead
        eyebrow={t('eyebrow')}
        title={t('title')}
        sub={t('description')}
        actions={
          <Menu
            align="end"
            trigger={
              <Button tone="primary" icon={<Plus size={18} aria-hidden="true" />}>
                {t('newButton')}
                <ChevronDown size={16} aria-hidden="true" />
              </Button>
            }
          >
            {CONTENT_TYPE_ORDER.map((type) => {
              const meta = CONTENT_TYPES[type]
              const Icon = meta.icon
              return (
                <MenuLink key={type} href={meta.newHref} icon={<Icon size={17} aria-hidden="true" />}>
                  {t(NEW_KEYS[type])}
                </MenuLink>
              )
            })}
          </Menu>
        }
      />

      <ContentToolbar value={filters} onChange={onFiltersChange} />
      <div className="ua-toolbar ua-in">
        <Segmented
          label={t('tabsLabel')}
          value={tab}
          onChange={onTabChange}
          options={(['all', ...CONTENT_TYPE_ORDER] as LibraryTab[]).map((key) => ({
            value: key,
            label: t(TAB_KEYS[key]),
          }))}
        />
        <Button
          aria-pressed={favoritesOnly}
          icon={<Star size={17} aria-hidden="true" fill={favoritesOnly ? 'currentColor' : 'none'} />}
          onClick={() => onFavoritesOnlyChange(!favoritesOnly)}
        >
          {t('favorites')}
        </Button>
      </div>

      <ContentRows
        status={status}
        items={rows}
        labels={{
          list: t('title'),
          colName: tc('colName'),
          colExtra: tc('colType'),
          colGrade: tc('colGrade'),
          colUpdated: tc('colUpdated'),
          favorite: tc('favorite'),
          unfavorite: tc('unfavorite'),
          moreActions: tc('moreActions'),
          open: tc('open'),
          delete: tc('delete'),
          loading: tc('loading'),
          loadMore: tc('loadMore'),
          errorTitle: t('errorTitle'),
          errorBody: tc('errorBody'),
          tryAgain: tc('tryAgain'),
        }}
        onFavorite={(row) => {
          const item = byKey.get(`${row.type}:${row.id}`)
          if (item) onFavoriteToggle(item)
        }}
        onRetry={() => onRetry?.()}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
        empty={
          filtering ? (
            <section className="ua-card ua-in">
              <Empty
                icon={<SearchX size={22} />}
                title={tc('noResultsTitle')}
                body={tc('noResultsBody')}
                action={
                  <Button tone="text" onClick={clearAll}>
                    {tc('filtersClear')}
                  </Button>
                }
              />
            </section>
          ) : (
            <ContentStudio />
          )
        }
      />
    </div>
  )
}
