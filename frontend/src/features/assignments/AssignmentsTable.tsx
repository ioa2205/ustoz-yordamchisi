'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react'
import { assignmentTypes } from '@app/zod-schemas/academic'
import type { Assignment } from '@app/types'
import {
  AppButton,
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@app/ui'
import {
  useAssignments,
  useDeleteAssignment,
  useSetAssignmentPublished,
} from './hooks'
import { AssignmentDialog } from './AssignmentDialog'
import { getFromCacheList } from '@/features/_shared/format'

const ALL = '__all__'

export function AssignmentsTable({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.assignments')
  const tType = useTranslations('classroom.assignmentType')
  const tad = useTranslations('classroom.assignmentDialog')
  const tc = useTranslations('classroom.common')
  const [typeFilter, setTypeFilter] = useState<string>(ALL)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Assignment | undefined>(undefined)

  const query = useAssignments(classroomId, typeFilter === ALL ? {} : { type: typeFilter })
  const setPublished = useSetAssignmentPublished(classroomId)
  const remove = useDeleteAssignment(classroomId)

  const items = useMemo(() => getFromCacheList<Assignment>(query.data?.pages), [query.data])

  function openCreate() {
    setEditing(undefined)
    setDialogOpen(true)
  }
  function openEdit(a: Assignment) {
    setEditing(a)
    setDialogOpen(true)
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder={t('filterType')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t('allTypes')}</SelectItem>
            {assignmentTypes.map((ty) => (
              <SelectItem key={ty} value={ty}>
                {tType(ty)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <AppButton onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" />
          {t('create')}
        </AppButton>
      </div>

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState title={tc('loadFailed')} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="size-5" />}
          title={t('empty')}
          action={
            <AppButton onClick={openCreate}>
              <Plus className="mr-1.5 h-4 w-4" />
              {t('create')}
            </AppButton>
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-lg border border-border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('title')}</TableHead>
                  <TableHead className="w-28">{t('filterType')}</TableHead>
                  <TableHead className="w-20">{t('maxScore')}</TableHead>
                  <TableHead className="w-32">{tad('dueAt')}</TableHead>
                  <TableHead className="w-28">{t('published')}</TableHead>
                  <TableHead className="w-24 text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.title}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal">
                        {tType(a.type)}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono tabular-nums">{a.maxScore}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {a.dueAt ? a.dueAt.slice(0, 10) : t('noDue')}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={a.isPublished}
                        onCheckedChange={(checked) => setPublished.mutate({ id: a.id, published: checked })}
                        aria-label={t('publish')}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <AppButton size="icon" variant="ghost" onClick={() => openEdit(a)} aria-label="edit">
                        <Pencil className="h-4 w-4" />
                      </AppButton>
                      <AppButton
                        size="icon"
                        variant="ghost"
                        aria-label={t('delete')}
                        onClick={() => confirm(t('confirmDelete')) && remove.mutate(a.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </AppButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile card list */}
          <ul className="space-y-2 md:hidden">
            {items.map((a) => (
              <li key={a.id} className="rounded-lg border border-border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 text-sm font-medium">{a.title}</p>
                  <div className="flex shrink-0 -mr-1">
                    <AppButton size="icon" variant="ghost" onClick={() => openEdit(a)} aria-label="edit">
                      <Pencil className="h-4 w-4" />
                    </AppButton>
                    <AppButton
                      size="icon"
                      variant="ghost"
                      aria-label={t('delete')}
                      onClick={() => confirm(t('confirmDelete')) && remove.mutate(a.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </AppButton>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                  <Badge variant="outline" className="font-normal">
                    {tType(a.type)}
                  </Badge>
                  <span className="font-mono tabular-nums">
                    {t('maxScore')} {a.maxScore}
                  </span>
                  <span>{a.dueAt ? a.dueAt.slice(0, 10) : t('noDue')}</span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
                  <span className="text-xs text-muted-foreground">
                    {a.isPublished ? t('published') : t('draft')}
                  </span>
                  <Switch
                    checked={a.isPublished}
                    onCheckedChange={(checked) => setPublished.mutate({ id: a.id, published: checked })}
                    aria-label={t('publish')}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {query.hasNextPage ? (
        <div className="flex justify-center">
          <AppButton variant="outline" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {query.isFetchingNextPage ? tc('loading') : tc('loadMore')}
          </AppButton>
        </div>
      ) : null}

      <AssignmentDialog
        classroomId={classroomId}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        assignment={editing}
      />
    </div>
  )
}
