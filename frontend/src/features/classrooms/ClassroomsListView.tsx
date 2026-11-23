'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { AlertTriangle, Check, ChevronRight, Plus, SearchX, Users } from 'lucide-react'
import type { Classroom } from '@app/types'
import {
  Button,
  Empty,
  LoadingRows,
  PageHead,
  Pill,
  Plate,
  Problem,
  SearchBox,
  Segmented,
} from '@/components/ua'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { useDayLabel } from '@/lib/use-day-label'
import { getFromCacheList } from '@/features/_shared/format'
import { useClassrooms } from './hooks'
import { CreateClassroomDialog } from './CreateClassroomDialog'
import { classMark, eventTopic, useClassAttention, useUpcomingLessons } from './class-pulse'
import { routes } from '@/lib/routes'

type Shelf = 'active' | 'archive'

/**
 * Classes (concept 21): every class as one row — who is in it, when it next
 * meets, and whether anyone in it needs attention.
 */
export function ClassroomsListView() {
  const t = useTranslations('classroom.list')
  const common = useTranslations('common')
  const [shelf, setShelf] = useState<Shelf>('active')
  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search.trim(), 250)
  const [createOpen, setCreateOpen] = useState(false)

  // Same params as Today and the lesson wizard, so they share a cache.
  const active = useClassrooms({ archived: false, pageSize: 50, ...(q ? { search: q } : {}) })
  const archived = useClassrooms({ archived: true, pageSize: 50, ...(q ? { search: q } : {}) })
  const query = shelf === 'active' ? active : archived
  const items = useMemo(() => getFromCacheList<Classroom>(query.data?.pages), [query.data])

  const ids = useMemo(() => (shelf === 'active' ? items.map((c) => c.id) : []), [items, shelf])
  const attention = useClassAttention(ids)
  const upcoming = useUpcomingLessons()
  const dayLabel = useDayLabel()

  const countOf = (source: typeof active) =>
    source.data && !source.hasNextPage ? getFromCacheList<Classroom>(source.data.pages).length : undefined

  const openCreate = () => setCreateOpen(true)

  let body
  if (query.isLoading) {
    body = <LoadingRows rows={4} label={common('loading')} />
  } else if (query.isError) {
    body = <Problem title={t('errorTitle')} retryLabel={common('retry')} onRetry={() => void query.refetch()} />
  } else if (items.length === 0) {
    body = q ? (
      <Empty
        icon={<SearchX size={22} />}
        title={t('noResultsTitle')}
        body={t('noResultsBody')}
        action={
          <Button tone="text" onClick={() => setSearch('')}>
            {common('clearSearch')}
          </Button>
        }
      />
    ) : shelf === 'archive' ? (
      <Empty title={t('archiveEmptyTitle')} body={t('archiveEmptyBody')} />
    ) : (
      <Empty
        icon={<Users size={22} />}
        title={t('emptyTitle')}
        body={t('emptyBody')}
        action={
          <Button tone="primary" icon={<Plus size={18} aria-hidden="true" />} onClick={openCreate}>
            {t('create')}
          </Button>
        }
      />
    )
  } else {
    body = (
      <ul className="ua-list" aria-label={t('listLabel')}>
        <li className="ua-list-head ua-class-row" aria-hidden="true">
          <span>{t('colClass')}</span>
          <span>{t('colPupils')}</span>
          <span>{t('colNext')}</span>
          <span>{t('colStatus')}</span>
        </li>
        {items.map((classroom) => {
          const count = classroom.studentCount ?? 0
          const next = upcoming.byClass.get(classroom.id)
          const topic = next ? eventTopic(next.title, classroom.name) : null
          const pulse = attention.get(classroom.id)
          const isArchived = Boolean(classroom.isArchived || classroom.archivedAt)
          const nextText = next ? dayLabel(next.startsAt) : upcoming.status === 'ready' ? t('nextNone') : null

          const status = isArchived ? (
            <Pill>{t('archived')}</Pill>
          ) : pulse && pulse.flagged > 0 ? (
            <Pill tone="warn" icon={<AlertTriangle size={14} aria-hidden="true" />}>
              {t('attention', { count: pulse.flagged })}
            </Pill>
          ) : pulse && pulse.scored > 0 ? (
            <Pill tone="ok" icon={<Check size={14} aria-hidden="true" />}>
              {t('allGood')}
            </Pill>
          ) : null

          return (
            <li key={classroom.id} className="ua-row ua-class-row">
              <div className="ua-row-main">
                <Plate kind="class">{classMark(classroom.name, classroom.gradeLevel)}</Plate>
                <div className="ua-row-text">
                  <Link href={routes.class(classroom.id)} className="ua-row-link ua-row-title">
                    {classroom.name}
                  </Link>
                  <span className="ua-row-sub">
                    <span className="ua-cr-col">{classroom.subject || '—'}</span>
                    <span className="ua-cr-narrow">
                      {[classroom.subject, t('students', { count })].filter(Boolean).join(' • ')}
                    </span>
                  </span>
                </div>
              </div>
              <span className="ua-row-cell ua-cr-col ua-num-cell">{t('students', { count })}</span>
              <span className="ua-row-cell ua-class-next">
                <span className="ua-cr-narrow ua-class-next-label">{t('colNext')}: </span>
                {nextText ?? <span className="ua-skel" style={{ width: 96, display: 'inline-block' }} />}
                {topic ? <small>{topic}</small> : null}
              </span>
              <span className="ua-class-status">{status}</span>
              <ChevronRight size={18} className="ua-class-go" aria-hidden="true" />
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="ua-page">
      <PageHead
        eyebrow={t('eyebrow')}
        title={t('title')}
        sub={t('description')}
        actions={
          <Button tone="primary" icon={<Plus size={18} aria-hidden="true" />} onClick={openCreate}>
            {t('create')}
          </Button>
        }
      />

      <div className="ua-toolbar ua-in">
        <Segmented
          label={t('stateLabel')}
          value={shelf}
          onChange={setShelf}
          options={[
            { value: 'active', label: t('active'), count: countOf(active) },
            { value: 'archive', label: t('archive'), count: countOf(archived) },
          ]}
        />
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder={t('searchPlaceholder')}
          clearLabel={common('clearSearch')}
        />
      </div>

      <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-busy={query.isLoading || undefined}>
        {body}
        {query.hasNextPage ? (
          <div className="ua-loadmore">
            <Button busy={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
              {common('loadMore')}
            </Button>
          </div>
        ) : null}
      </section>

      <CreateClassroomDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  )
}
