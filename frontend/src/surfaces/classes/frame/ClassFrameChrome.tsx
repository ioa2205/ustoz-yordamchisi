'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  ClipboardCheck,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Classroom } from '@app/types'
import {
  Button,
  IconButton,
  LinkButton,
  Menu,
  MenuGap,
  MenuItem,
  Note,
  PageHead,
  Popover,
  Problem,
  RouteTabs,
  Skeleton,
} from '@/components/desk'
import { routes } from '@/lib/routes'
import { classSubtitle, switchClassHref } from '../classes-model'

export interface ClassFrameChromeProps {
  classroomId: string
  classroom: Classroom | null
  studentCount: number | null
  classes: Classroom[]
  pathname: string
  todayKey: string | null
  status: 'loading' | 'ready' | 'not-found' | 'error'
  onRetry: () => void
  onEdit: () => void
  onArchiveToggle: () => void
  onDelete: () => void
  children: ReactNode
}

export function ClassFrameChrome({
  classroomId,
  classroom,
  studentCount,
  classes,
  pathname,
  todayKey,
  status,
  onRetry,
  onEdit,
  onArchiveToggle,
  onDelete,
  children,
}: ClassFrameChromeProps) {
  const t = useTranslations('app')
  const [switcherOpen, setSwitcherOpen] = useState(false)

  if (status === 'not-found' || status === 'error') {
    return (
      <div className="yd-class-page">
        <PageHead
          size="compact"
          crumbs={[{ label: t('classes.frame.crumbsClasses'), href: routes.classes() }, { label: '…' }]}
          crumbsLabel={t('kit.breadcrumbs')}
          title={
            status === 'not-found'
              ? t('classes.frame.notFoundTitle')
              : t('classes.frame.errorTitle')
          }
          actions={
            <LinkButton href={routes.classes()} tone="quiet">
              {t('classes.frame.backToClasses')}
            </LinkButton>
          }
        />
        <Problem
          title={
            status === 'not-found'
              ? t('classes.frame.notFoundTitle')
              : t('classes.frame.errorTitle')
          }
          body={status === 'not-found' ? t('classes.frame.notFoundBody') : undefined}
          retryLabel={status === 'error' ? t('common.retry') : undefined}
          onRetry={status === 'error' ? onRetry : undefined}
        />
      </div>
    )
  }

  const archived = Boolean(classroom?.isArchived || classroom?.archivedAt)
  const subject = classroom ? classSubtitle(classroom) : null
  const count = studentCount ?? classroom?.studentCount ?? 0
  const softText = classroom
    ? [subject, t('classes.frame.studentsCount', { count })].filter(Boolean).join(' · ')
    : null

  const prepareHref = routes.create({
    kind: 'lesson',
    classroomId,
    ...(classroom?.subject ? { subject: classroom.subject } : {}),
    ...(classroom?.gradeLevel ? { grade: classroom.gradeLevel } : {}),
  })
  const attendanceHref = routes.classJournal(classroomId, {
    view: 'attendance',
    ...(todayKey ? { date: todayKey } : {}),
  })

  const tabs = [
    { href: routes.class(classroomId), label: t('classes.tabs.overview'), exact: true },
    { href: routes.classStudents(classroomId), label: t('classes.tabs.students'), exact: false },
    { href: routes.classJournal(classroomId), label: t('classes.tabs.journal'), exact: false },
    { href: routes.classPlan(classroomId), label: t('classes.tabs.plan'), exact: false },
    { href: routes.classSupport(classroomId), label: t('classes.tabs.support'), exact: false },
  ]

  return (
    <div className="yd-class-page">
      <PageHead
        crumbs={[
          { label: t('classes.frame.crumbsClasses'), href: routes.classes() },
          { label: classroom?.name ?? '…' },
        ]}
        crumbsLabel={t('kit.breadcrumbs')}
        title={
          classroom ? (
            <span className="yd-class-head-row">
              <span>{classroom.name}</span>
              <Popover
                open={switcherOpen}
                onOpenChange={setSwitcherOpen}
                label={t('classes.frame.switchLabel')}
                className="yd-class-switcher-pop"
                trigger={
                  <button
                    type="button"
                    className="yd-class-switcher-btn"
                    aria-label={t('classes.frame.switchClass')}
                    aria-expanded={switcherOpen}
                  >
                    <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                }
              >
                <div className="yd-class-switcher-label">{t('classes.frame.switchLabel')}</div>
                {classes.length === 0 ? (
                  <p className="yd-hint" style={{ padding: '8px 10px' }}>
                    {t('classes.frame.switchEmpty')}
                  </p>
                ) : (
                  <div className="yd-class-switcher-list">
                    {classes.map((option) => {
                      const current = option.id === classroomId
                      return (
                        <Link
                          key={option.id}
                          href={switchClassHref(pathname, option.id)}
                          className="yd-class-switcher-item"
                          aria-current={current ? 'true' : undefined}
                          onClick={() => setSwitcherOpen(false)}
                        >
                          <span>{option.name}</span>
                          {option.subject ? <small>{option.subject}</small> : null}
                        </Link>
                      )
                    })}
                  </div>
                )}
              </Popover>
            </span>
          ) : (
            <Skeleton width={220} height={36} radius={10} />
          )
        }
        soft={softText ?? undefined}
        actions={
          <>
            <LinkButton tone="assist" href={prepareHref}>
              {t('classes.frame.prepareLesson')}
            </LinkButton>
            <LinkButton
              tone="quiet"
              href={attendanceHref}
              icon={<ClipboardCheck size={16} strokeWidth={1.75} aria-hidden="true" />}
            >
              {t('classes.frame.takeAttendance')}
            </LinkButton>
            <Menu
              trigger={
                <IconButton
                  tone="quiet"
                  label={t('classes.frame.more')}
                  disabled={!classroom}
                  icon={<MoreHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />}
                />
              }
            >
              <MenuItem
                icon={<Pencil size={16} strokeWidth={1.75} aria-hidden="true" />}
                onSelect={onEdit}
              >
                {t('classes.frame.edit')}
              </MenuItem>
              <MenuItem
                icon={
                  archived ? (
                    <ArchiveRestore size={16} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Archive size={16} strokeWidth={1.75} aria-hidden="true" />
                  )
                }
                onSelect={onArchiveToggle}
              >
                {archived ? t('classes.frame.unarchive') : t('classes.frame.archive')}
              </MenuItem>
              <MenuGap />
              <MenuItem
                tone="danger"
                icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
                onSelect={onDelete}
              >
                {t('classes.frame.delete')}
              </MenuItem>
            </Menu>
          </>
        }
      />

      {archived ? (
        <Note
          tone="info"
          className="yd-class-frame-note"
          action={
            <Button size="sm" tone="quiet" onClick={onArchiveToggle}>
              {t('classes.frame.unarchive')}
            </Button>
          }
        >
          {t('classes.frame.archivedNote')}
        </Note>
      ) : null}

      <RouteTabs
        label={t('classes.tabs.label')}
        items={tabs}
        className="yd-class-tabs"
      />

      <div className="yd-class-body">{children}</div>
    </div>
  )
}
