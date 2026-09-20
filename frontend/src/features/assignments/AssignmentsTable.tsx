'use client'

import { useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ClipboardList, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { assignmentTypes } from '@app/zod-schemas/academic'
import type { Assignment } from '@app/types'
import {
  Button,
  Empty,
  LoadingRows,
  Menu,
  MenuGap,
  MenuItem,
  Plate,
  Problem,
  Select,
  UaSwitch,
  useConfirm,
} from '@/components/ua'
import { formatDayMonth } from '@/lib/dates'
import { getFromCacheList } from '@/features/_shared/format'
import { useAssignments, useDeleteAssignment, useSetAssignmentPublished } from './hooks'
import { AssignmentDialog } from './AssignmentDialog'

/** A class's assignments: what was set, when it is due, and whether pupils see it. */
export function AssignmentsTable({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.assignments')
  const types = useTranslations('classroom.assignmentType')
  const common = useTranslations('common')
  const locale = useLocale()
  const confirm = useConfirm()
  const [type, setType] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Assignment | undefined>(undefined)

  const query = useAssignments(classroomId, type ? { type } : {})
  const setPublished = useSetAssignmentPublished(classroomId)
  const remove = useDeleteAssignment(classroomId)
  const items = useMemo(() => getFromCacheList<Assignment>(query.data?.pages), [query.data])

  const openCreate = () => {
    setEditing(undefined)
    setDialogOpen(true)
  }
  const openEdit = (assignment: Assignment) => {
    setEditing(assignment)
    setDialogOpen(true)
  }
  async function onDelete(assignment: Assignment) {
    const ok = await confirm({
      title: t('confirmDelete', { title: assignment.title }),
      body: t('confirmDeleteBody'),
      confirmLabel: common('delete'),
      cancelLabel: common('cancel'),
      closeLabel: common('close'),
    })
    if (ok) remove.mutate(assignment.id)
  }

  let body
  if (query.isLoading) {
    body = <LoadingRows rows={4} label={common('loading')} />
  } else if (query.isError) {
    body = <Problem title={t('errorTitle')} retryLabel={common('retry')} onRetry={() => void query.refetch()} />
  } else if (items.length === 0) {
    body = type ? (
      <Empty
        icon={<ClipboardList size={22} />}
        title={t('noResultsTitle')}
        action={
          <Button tone="text" onClick={() => setType('')}>
            {common('clearFilters')}
          </Button>
        }
      />
    ) : (
      <Empty
        icon={<ClipboardList size={22} />}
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
        <li className="ua-list-head ua-asg-row" aria-hidden="true">
          <span>{t('colTitle')}</span>
          <span>{t('colDue')}</span>
          <span>{t('colScore')}</span>
          <span>{t('colPublished')}</span>
        </li>
        {items.map((assignment) => {
          const due = assignment.dueAt ? formatDayMonth(new Date(assignment.dueAt), locale) : t('noDue')
          return (
            <li key={assignment.id} className="ua-row ua-asg-row">
              <div className="ua-row-main">
                <Plate kind="accent">
                  <ClipboardList size={19} />
                </Plate>
                <div className="ua-row-text">
                  <button type="button" className="ua-row-link ua-row-title" onClick={() => openEdit(assignment)}>
                    {assignment.title}
                  </button>
                  <span className="ua-row-sub">
                    <span className="ua-cr-col">{types(assignment.type)}</span>
                    <span className="ua-cr-narrow">
                      {[types(assignment.type), due, t('maxScore', { max: assignment.maxScore })].join(' • ')}
                    </span>
                  </span>
                </div>
              </div>
              <span className="ua-row-cell ua-cr-col">{due}</span>
              <span className="ua-row-cell ua-cr-col ua-num-cell">{t('maxScore', { max: assignment.maxScore })}</span>
              <span className="ua-asg-pub">
                <UaSwitch
                  checked={assignment.isPublished}
                  onCheckedChange={(checked) => setPublished.mutate({ id: assignment.id, published: checked })}
                  aria-label={t('publish', { title: assignment.title })}
                />
                <span className="ua-asg-pub-label">{assignment.isPublished ? t('published') : t('draft')}</span>
              </span>
              <Menu
                trigger={
                  <Button tone="ghost" size="sm" iconOnly aria-label={`${common('moreActions')}: ${assignment.title}`}>
                    <MoreHorizontal size={18} aria-hidden="true" />
                  </Button>
                }
              >
                <MenuItem icon={<Pencil size={17} aria-hidden="true" />} onSelect={() => openEdit(assignment)}>
                  {t('edit')}
                </MenuItem>
                <MenuGap />
                <MenuItem tone="danger" icon={<Trash2 size={17} aria-hidden="true" />} onSelect={() => void onDelete(assignment)}>
                  {t('delete')}
                </MenuItem>
              </Menu>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <>
      <div className="ua-toolbar ua-in">
        <Select value={type} onChange={(e) => setType(e.target.value)} aria-label={t('filterType')}>
          <option value="">{t('allTypes')}</option>
          {assignmentTypes.map((value) => (
            <option key={value} value={value}>
              {types(value)}
            </option>
          ))}
        </Select>
        <div className="ua-toolbar-end">
          <Button icon={<Plus size={18} aria-hidden="true" />} onClick={openCreate}>
            {t('create')}
          </Button>
        </div>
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

      <AssignmentDialog classroomId={classroomId} open={dialogOpen} onOpenChange={setDialogOpen} assignment={editing} />
    </>
  )
}
