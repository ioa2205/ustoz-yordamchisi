'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Plus, Users } from 'lucide-react'
import type { Classroom } from '@app/types'
import {
  AppButton,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  PageContainer,
  PageHeader,
  Switch,
} from '@app/ui'
import { useClassrooms } from './hooks'
import { CreateClassroomDialog } from './CreateClassroomDialog'
import { getFromCacheList } from '@/features/_shared/format'

export function ClassroomsListView() {
  const t = useTranslations('classroom.list')
  const tc = useTranslations('classroom.common')
  const [search, setSearch] = useState('')
  const [archived, setArchived] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)

  const query = useClassrooms({ search: search || undefined, archived })
  const items = useMemo(
    () => getFromCacheList<Classroom>(query.data?.pages),
    [query.data],
  )

  return (
    <PageContainer>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <AppButton onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('create')}
          </AppButton>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          className="max-w-xs"
        />
        <div className="flex items-center gap-2">
          <Switch id="show-archived" checked={archived} onCheckedChange={setArchived} />
          <Label htmlFor="show-archived" className="text-sm">
            {t('showArchived')}
          </Label>
        </div>
      </div>

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState title={tc('loadFailed')} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title={t('empty')}
          action={
            <AppButton onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              {t('create')}
            </AppButton>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((c) => (
            <Link
              key={c.id}
              href={`/classrooms/${c.id}`}
              className="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card className="h-full border-border transition-all hover:-translate-y-0.5 hover:border-accent-300 hover:shadow-[var(--shadow-panel)]">
                <CardHeader className="gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="font-display text-lg font-medium tracking-[-0.01em]">
                      {c.name}
                    </CardTitle>
                    {c.isArchived || c.archivedAt ? (
                      <Badge variant="secondary">{t('archived')}</Badge>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {[c.subject, c.gradeLevel, c.academicYear].filter(Boolean).join(' · ')}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[0.65rem] uppercase tracking-[0.1em] text-muted-foreground">
                    <Users className="h-3.5 w-3.5" />
                    {t('students', { count: c.studentCount ?? 0 })}
                  </p>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {query.hasNextPage ? (
        <div className="flex justify-center pt-2">
          <AppButton
            variant="outline"
            onClick={() => query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
          >
            {query.isFetchingNextPage ? tc('loading') : tc('loadMore')}
          </AppButton>
        </div>
      ) : null}

      <CreateClassroomDialog open={createOpen} onOpenChange={setCreateOpen} />
    </PageContainer>
  )
}
