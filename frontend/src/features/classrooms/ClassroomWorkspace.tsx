'use client'

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Archive, ArchiveRestore, FilePlus2, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import {
  Button,
  LinkButton,
  Menu,
  MenuGap,
  MenuItem,
  Note,
  PageHead,
  Problem,
  RouteTabs,
  useConfirm,
} from '@/components/ua'
import { isApiError } from '@/lib/api/error'
import { routes } from '@/lib/routes'
import {
  useArchiveClassroom,
  useClassroom,
  useClassroomDashboard,
  useDeleteClassroom,
  useUnarchiveClassroom,
} from './hooks'
import { CreateClassroomDialog } from './CreateClassroomDialog'

const TABS = [
  { key: 'overview', href: (id: string) => routes.class(id), exact: true },
  { key: 'roster', href: (id: string) => routes.classStudents(id), exact: false },
  { key: 'journal', href: (id: string) => routes.classJournal(id), exact: false },
  { key: 'plan', href: (id: string) => routes.classPlan(id), exact: false },
  { key: 'support', href: (id: string) => routes.classSupport(id), exact: false },
] as const

/**
 * One class (concept 22): breadcrumbs, the class name, who and when, the
 * "create a lesson" action, then its sections as route tabs.
 */
export function ClassroomWorkspace({ classroomId, children }: { classroomId: string; children: ReactNode }) {
  const t = useTranslations('classroom.workspace')
  const tabs = useTranslations('classroom.tabs')
  const list = useTranslations('classroom.list')
  const common = useTranslations('common')
  const router = useRouter()
  const confirm = useConfirm()
  const query = useClassroom(classroomId)
  const classroom = query.data
  const dashboard = useClassroomDashboard(classroomId)
  const archive = useArchiveClassroom()
  const unarchive = useUnarchiveClassroom()
  const remove = useDeleteClassroom()
  const [editOpen, setEditOpen] = useState(false)

  if (query.isError) {
    const missing = isApiError(query.error) && (query.error.status === 404 || query.error.status === 403)
    return (
      <div className="ua-page">
        <PageHead
          size="compact"
          crumbs={[{ label: list('title'), href: routes.classes() }, { label: '…' }]}
          crumbsLabel={common('breadcrumbs')}
          title={missing ? t('notFoundTitle') : list('errorTitle')}
        />
        <section className="ua-card">
          {missing ? (
            <Problem title={t('notFoundTitle')} body={t('notFoundBody')} />
          ) : (
            <Problem title={list('errorTitle')} retryLabel={common('retry')} onRetry={() => void query.refetch()} />
          )}
          <div className="ua-form-actions" data-start="">
            <LinkButton href={routes.classes()}>{t('back')}</LinkButton>
          </div>
        </section>
      </div>
    )
  }

  const archived = Boolean(classroom?.isArchived || classroom?.archivedAt)
  const heading = classroom
    ? classroom.subject && !classroom.name.toLowerCase().includes(classroom.subject.toLowerCase())
      ? `${classroom.name} • ${classroom.subject}`
      : classroom.name
    : null


  async function onArchive() {
    if (!classroom) return
    if (archived) {
      unarchive.mutate(classroom.id)
      return
    }
    const ok = await confirm({
      title: t('archiveTitle', { name: classroom.name }),
      body: t('archiveBody'),
      confirmLabel: t('archive'),
      cancelLabel: common('cancel'),
      closeLabel: common('close'),
      tone: 'primary',
    })
    if (ok) archive.mutate(classroom.id)
  }

  async function onDelete() {
    if (!classroom) return
    const ok = await confirm({
      title: t('deleteTitle', { name: classroom.name }),
      body: t('deleteBody'),
      confirmLabel: common('delete'),
      cancelLabel: common('cancel'),
      closeLabel: common('close'),
    })
    if (!ok) return
    remove.mutate(classroom.id, { onSuccess: () => router.push(routes.classes()) })
  }

  const sub = classroom ? (
    <span className="ua-meta">
      <span>{t('students', { count: dashboard.data?.studentCount ?? classroom.studentCount ?? 0 })}</span>
      {classroom.academicYear ? <span>{t('yearValue', { year: classroom.academicYear })}</span> : null}
    </span>
  ) : (
    <span className="ua-skel" style={{ width: 220, height: 16, marginTop: 6 }} />
  )

  return (
    <div className="ua-page">
      <PageHead
        crumbs={[{ label: list('title'), href: routes.classes() }, { label: classroom?.name ?? '…' }]}
        crumbsLabel={common('breadcrumbs')}
        title={heading ?? <span className="ua-skel" style={{ width: 260, height: 40 }} />}
        sub={sub}
        actions={
          <>
            <LinkButton
              tone="primary"
              href={routes.create({
                kind: 'lesson',
                classroomId,
                subject: classroom?.subject ?? undefined,
                grade: classroom?.gradeLevel ?? undefined,
              })}
              icon={<FilePlus2 size={18} aria-hidden="true" />}
            >
              {t('createLesson')}
            </LinkButton>
            <Menu
              trigger={
                <Button iconOnly aria-label={t('more')} disabled={!classroom}>
                  <MoreHorizontal size={20} aria-hidden="true" />
                </Button>
              }
            >
              <MenuItem icon={<Pencil size={17} aria-hidden="true" />} onSelect={() => setEditOpen(true)}>
                {t('edit')}
              </MenuItem>
              <MenuItem
                icon={archived ? <ArchiveRestore size={17} aria-hidden="true" /> : <Archive size={17} aria-hidden="true" />}
                onSelect={() => void onArchive()}
              >
                {archived ? t('unarchive') : t('archive')}
              </MenuItem>
              <MenuGap />
              <MenuItem tone="danger" icon={<Trash2 size={17} aria-hidden="true" />} onSelect={() => void onDelete()}>
                {t('delete')}
              </MenuItem>
            </Menu>
          </>
        }
      />

      {archived ? (
        <Note icon={<Archive size={18} aria-hidden="true" />} className="ua-in ua-gap-bottom">
          {t('archivedNote')}
        </Note>
      ) : null}

      <RouteTabs
        label={tabs('label')}
        items={TABS.map((tab) => ({
          href: tab.href(classroomId),
          label: tabs(tab.key),
          exact: tab.exact,
        }))}
      />

      <div className="ua-stack">{children}</div>

      <CreateClassroomDialog open={editOpen} onOpenChange={setEditOpen} classroom={classroom} />
    </div>
  )
}
