'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Pencil, Plus, Trash2 } from 'lucide-react'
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
        <EmptyState title={t('empty')} action={<AppButton onClick={openCreate}>{t('create')}</AppButton>} />
      ) : (
        <div className="rounded-lg border">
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
                    <Badge variant="outline">{tType(a.type)}</Badge>
                  </TableCell>
                  <TableCell className="tabular-nums">{a.maxScore}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {a.dueAt ? a.dueAt.slice(0, 10) : t('noDue')}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={a.isPublished}
                      onCheckedChange={(checked) =>
                        setPublished.mutate({ id: a.id, published: checked })
                      }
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
