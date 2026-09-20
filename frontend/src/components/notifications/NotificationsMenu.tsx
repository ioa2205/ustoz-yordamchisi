'use client'

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import {
  AudioLines,
  Bell,
  CalendarDays,
  ClipboardCheck,
  Download,
  FileText,
  Folder,
  HandHeart,
  Presentation,
  RefreshCw,
  RotateCw,
  TriangleAlert,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useUiStore } from '@/stores/ui-store'
import { formatDayMonth } from '@/lib/dates'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationsCount,
} from '@/lib/notifications/use-notifications'
import { describeNotice, relativeTime, type Notice, type NoticeKind } from './notice-model'

const ICONS: Record<NoticeKind, LucideIcon> = {
  lesson: FileText,
  material: Folder,
  presentation: Presentation,
  quiz: ClipboardCheck,
  summary: AudioLines,
  students: Users,
  support: HandHeart,
  export: Download,
  calendar: CalendarDays,
  emaktab: RefreshCw,
  other: Bell,
}

/**
 * The bell in the top bar and the short panel it opens — what finished, what
 * didn't, and a way to it. Built like the account menu: a button and a panel
 * of ordinary links, closed by Escape, a click outside or a change of page.
 */
export function NotificationsMenu() {
  const t = useTranslations('nav')
  const open = useUiStore((state) => state.notificationsDrawerOpen)
  const setOpen = useUiStore((state) => state.setNotificationsDrawerOpen)
  const { data: unread } = useUnreadNotificationsCount()
  const count = unread?.count ?? 0
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const pathname = usePathname()

  useEffect(() => {
    setOpen(false)
  }, [pathname, setOpen])

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, setOpen])

  return (
    <div className="ua-notices" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="ua-icon"
        aria-label={t('shell.notifications', { count })}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
      >
        <Bell size={20} aria-hidden="true" />
        {count > 0 ? <span className="ua-dot" aria-hidden="true" /> : null}
      </button>
      {open ? <NoticePanel id={panelId} onLeave={() => setOpen(false)} /> : null}
    </div>
  )
}

function NoticePanel({ id, onLeave }: { id: string; onLeave: () => void }) {
  const t = useTranslations('nav')
  const locale = useLocale()
  const { data, isLoading, isError, refetch } = useNotifications({ limit: 30 })
  const markRead = useMarkNotificationRead()
  const markAll = useMarkAllNotificationsRead()
  // One "now" per opening keeps every row's age consistent.
  const [now] = useState(() => Date.now())

  const notices = useMemo(() => (data?.items ?? []).map(describeNotice), [data])
  const unreadCount = data?.unreadCount ?? notices.filter((notice) => notice.unread).length

  const title = (notice: Notice) =>
    notice.text?.title ??
    (notice.failed ? t('notices.failed', { kind: notice.kind }) : t('notices.done', { kind: notice.kind }))
  const body = (notice: Notice) =>
    notice.text ? notice.text.body : notice.failed ? t('notices.failedBody') : null
  const when = (notice: Notice) => {
    const age = relativeTime(notice.createdAt, now)
    if (age.unit === 'date') return formatDayMonth(new Date(notice.createdAt), locale)
    return 'count' in age ? t(`notices.time.${age.unit}`, { count: age.count }) : t(`notices.time.${age.unit}`)
  }

  let content: ReactNode
  if (isLoading) {
    content = (
      <div aria-hidden="true">
        {[0, 1, 2].map((row) => (
          <div key={row} className="ua-notice-row">
            <span className="ua-skel" style={{ width: 34, height: 34, borderRadius: 10 }} />
            <span style={{ flex: 1 }}>
              <span className="ua-skel" style={{ width: '64%' }} />
              <span className="ua-skel" style={{ width: '30%', height: 11, marginTop: 8 }} />
            </span>
          </div>
        ))}
      </div>
    )
  } else if (isError && !data) {
    // A failed background refresh keeps what's already on screen.
    content = (
      <div className="ua-notices-empty">
        <b>{t('notices.error')}</b>
        <button type="button" className="ua-retry" onClick={() => void refetch()}>
          <RotateCw size={16} aria-hidden="true" />
          {t('notices.retry')}
        </button>
      </div>
    )
  } else if (notices.length === 0) {
    content = (
      <div className="ua-notices-empty">
        <span className="ua-empty-mark" aria-hidden="true">
          <Bell size={20} />
        </span>
        <b>{t('notices.emptyTitle')}</b>
        <p>{t('notices.emptyBody')}</p>
      </div>
    )
  } else {
    content = (
      <ul className="ua-notices-list">
        {notices.map((notice) => {
          const Icon = notice.failed ? TriangleAlert : ICONS[notice.kind]
          const inner = (
            <>
              <span className="ua-notice-plate" data-tone={notice.failed ? 'danger' : undefined} aria-hidden="true">
                <Icon size={17} strokeWidth={1.9} />
              </span>
              <span className="ua-notice-text">
                <b>{title(notice)}</b>
                {body(notice) ? <small>{body(notice)}</small> : null}
                <time dateTime={notice.createdAt}>{when(notice)}</time>
              </span>
              {notice.unread ? (
                <span className="ua-notice-dot">
                  <span className="sr-only">{t('notices.unread')}</span>
                </span>
              ) : null}
            </>
          )
          const read = () => {
            if (notice.unread) markRead.mutate({ id: notice.id })
          }
          return (
            <li key={notice.id}>
              {notice.href ? (
                <Link
                  href={notice.href}
                  className="ua-notice-row"
                  data-unread={notice.unread}
                  onClick={() => {
                    read()
                    onLeave()
                  }}
                >
                  {inner}
                </Link>
              ) : notice.unread ? (
                <button type="button" className="ua-notice-row" data-unread="true" onClick={read}>
                  {inner}
                </button>
              ) : (
                <div className="ua-notice-row">{inner}</div>
              )}
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <section className="ua-notices-panel" id={id} aria-labelledby={`${id}-title`}>
      <div className="ua-notices-head">
        <h2 id={`${id}-title`}>{t('notices.title')}</h2>
        {unreadCount > 0 ? (
          <button
            type="button"
            className="ua-notices-all"
            disabled={markAll.isPending}
            onClick={() => markAll.mutate()}
          >
            {t('notices.markAll')}
          </button>
        ) : null}
      </div>
      {content}
    </section>
  )
}
