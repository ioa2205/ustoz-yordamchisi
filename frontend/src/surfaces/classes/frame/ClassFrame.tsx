'use client'

import '@/styles/desk-classes.css'
import { useMemo, useState, type ReactNode } from 'react'
import { notFound, usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { Classroom } from '@app/types'
import { toast } from '@app/ui'
import { useConfirm } from '@/components/desk'
import { getFromCacheList } from '@/features/_shared/format'
import {
  useArchiveClassroom,
  useClassroom,
  useClassroomDashboard,
  useClassrooms,
  useDeleteClassroom,
  useUnarchiveClassroom,
} from '@/features/classrooms/hooks'
import { isApiError } from '@/lib/api/error'
import { routes } from '@/lib/routes'
import { useNow } from '@/lib/time/useNow'
import { localDateKey } from '@/surfaces/today/today-model'
import { ClassDialog } from '../parts/ClassDialog'
import { ClassFrameChrome } from './ClassFrameChrome'

export function ClassFrame({
  classroomId,
  children,
}: {
  classroomId: string
  children: ReactNode
}) {
  const t = useTranslations('app')
  const pathname = usePathname() ?? ''
  const router = useRouter()
  const confirm = useConfirm()
  const now = useNow()

  const query = useClassroom(classroomId)
  const dashboard = useClassroomDashboard(classroomId)
  const classesQuery = useClassrooms({ archived: false, pageSize: 50 })
  const archive = useArchiveClassroom()
  const unarchive = useUnarchiveClassroom()
  const remove = useDeleteClassroom()

  const [editOpen, setEditOpen] = useState(false)

  const classroom = query.data ?? null
  const classes = useMemo(() => {
    const active = getFromCacheList<Classroom>(classesQuery.data?.pages)
    if (classroom && !active.some((item) => item.id === classroom.id)) {
      return [classroom, ...active]
    }
    return active
  }, [classesQuery.data, classroom])

  const status: 'loading' | 'ready' | 'not-found' | 'error' = query.isError
    ? isApiError(query.error) && (query.error.status === 404 || query.error.status === 403)
      ? 'not-found'
      : 'error'
    : query.isLoading
      ? 'loading'
      : 'ready'

  if (status === 'not-found') notFound()

  const archived = Boolean(classroom?.isArchived || classroom?.archivedAt)

  async function onArchiveToggle() {
    if (!classroom) return
    if (archived) {
      unarchive.mutate(classroom.id, {
        onSuccess: () => toast.success(t('classes.frame.unarchivedToast')),
      })
      return
    }
    const ok = await confirm({
      title: t('classes.frame.archiveConfirmTitle', { name: classroom.name }),
      body: t('classes.frame.archiveConfirmBody'),
      confirmLabel: t('classes.frame.archive'),
      cancelLabel: t('common.cancel'),
      closeLabel: t('common.close'),
      tone: 'primary',
    })
    if (ok) {
      archive.mutate(classroom.id, {
        onSuccess: () => toast.success(t('classes.frame.archivedToast')),
      })
    }
  }

  async function onDelete() {
    if (!classroom) return
    const ok = await confirm({
      title: t('classes.frame.deleteConfirmTitle', { name: classroom.name }),
      body: t('classes.frame.deleteConfirmBody'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      closeLabel: t('common.close'),
      tone: 'danger',
    })
    if (!ok) return
    remove.mutate(classroom.id, {
      onSuccess: () => {
        toast.success(t('classes.frame.deletedToast'))
        router.push(routes.classes())
      },
    })
  }

  return (
    <>
      <ClassFrameChrome
        classroomId={classroomId}
        classroom={classroom}
        studentCount={dashboard.data?.studentCount ?? classroom?.studentCount ?? null}
        classes={classes}
        pathname={pathname}
        todayKey={now ? localDateKey(now) : null}
        status={status}
        onRetry={() => void query.refetch()}
        onEdit={() => setEditOpen(true)}
        onArchiveToggle={() => void onArchiveToggle()}
        onDelete={() => void onDelete()}
      >
        {children}
      </ClassFrameChrome>

      <ClassDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        classroom={classroom ?? undefined}
      />
    </>
  )
}
