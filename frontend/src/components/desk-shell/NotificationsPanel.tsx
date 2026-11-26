'use client'

import { useMemo, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react'
import Link from 'next/link'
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
import { Button } from '@/components/desk/Button'
import { IconButton } from '@/components/desk/IconButton'
import { Popover } from '@/components/desk/Popover'
import { Sheet } from '@/components/desk/Sheet'
import { Skeleton } from '@/components/desk/Loading'
import { formatDayMonth } from '@/lib/dates'
import { relativeTime, type Notice, type NoticeKind } from '@/components/notifications/notice-model'
import type { NotificationsViewProps } from './NotificationsPopover'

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

const WIDE = '(min-width: 760px)'

function subscribeWide(onChange: () => void) {
  const media = window.matchMedia(WIDE)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** True from 760px; false on the server and through hydration. */
function useWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  )
}

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString()

export interface NotificationsPanelProps extends NotificationsViewProps {
  bellRef?: RefObject<HTMLButtonElement | null> | undefined
}

/**
 * The bell panel loaded on first open: a popover from 760px, a bottom sheet below.
 * Items are grouped Today / Earlier; support suggestions carry the amber dot
 * because the assistant made them.
 */
export function NotificationsPanel(props: NotificationsPanelProps) {
  const t = useTranslations('app')
  const wide = useWide()
  const { open, onOpenChange, unreadCount, bellRef } = props

  const bell = (
    <IconButton
      ref={bellRef}
      label={t('shell.notifications', { count: unreadCount })}
      icon={
        <span className="yd-bell">
          <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
          {unreadCount > 0 ? <span className="yd-bell-dot" aria-hidden="true" /> : null}
        </span>
      }
      aria-haspopup="dialog"
      aria-expanded={open}
      {...(wide ? {} : { onClick: () => onOpenChange(!open) })}
    />
  )

  if (wide) {
    return (
      <Popover
        open={open}
        onOpenChange={onOpenChange}
        trigger={bell}
        align="end"
        label={t('notifications.title')}
        className="yd-notices-pop"
      >
        <NoticePanel {...props} showTitle />
      </Popover>
    )
  }

  return (
    <>
      {bell}
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        side="bottom"
        title={t('notifications.title')}
        closeLabel={t('kit.close')}
        onCloseAutoFocus={(event) => {
          const btn = bellRef?.current
          if (btn?.isConnected && btn.getClientRects().length > 0) {
            event.preventDefault()
            btn.focus()
          }
        }}
      >
        <NoticePanel {...props} showTitle={false} />
      </Sheet>
    </>
  )
}

function NoticePanel({
  onOpenChange,
  notices,
  unreadCount,
  status,
  onRetry,
  onRead,
  onMarkAll,
  markingAll,
  now: fixedNow,
  showTitle,
}: NotificationsViewProps & { showTitle: boolean }) {
  const t = useTranslations('app.notifications')
  const locale = useLocale()
  // One "now" per opening keeps every row's age consistent.
  const [now] = useState(() => fixedNow ?? Date.now())

  const groups = useMemo(() => {
    const today = notices.filter((notice) => sameDay(Date.parse(notice.createdAt), now))
    const earlier = notices.filter((notice) => !sameDay(Date.parse(notice.createdAt), now))
    return [
      { key: 'today', items: today },
      { key: 'earlier', items: earlier },
    ].filter((group) => group.items.length > 0)
  }, [notices, now])

  const title = (notice: Notice) =>
    notice.text?.title ??
    (notice.failed ? t('failed', { kind: notice.kind }) : t('done', { kind: notice.kind }))
  const body = (notice: Notice) =>
    notice.text ? notice.text.body : notice.failed ? t('failedBody') : null
  const when = (notice: Notice) => {
    const age = relativeTime(notice.createdAt, now)
    if (age.unit === 'date') return formatDayMonth(new Date(notice.createdAt), locale)
    return 'count' in age ? t(`time.${age.unit}`, { count: age.count }) : t(`time.${age.unit}`)
  }

  let content: ReactNode
  if (status === 'loading') {
    content = (
      <div className="yd-notice-skel" aria-hidden="true">
        {[0, 1, 2].map((row) => (
          <div key={row} className="yd-notice">
            <Skeleton width={36} height={36} radius={12} />
            <span style={{ flex: 1, display: 'grid', gap: 8 }}>
              <Skeleton width="64%" />
              <Skeleton width="30%" height={11} />
            </span>
          </div>
        ))}
      </div>
    )
  } else if (status === 'error' && notices.length === 0) {
    content = (
      <div className="yd-notices-empty" role="alert">
        <b>{t('error')}</b>
        <Button
          tone="quiet"
          size="sm"
          icon={<RotateCw size={16} strokeWidth={1.75} aria-hidden="true" />}
          onClick={onRetry}
        >
          {t('retry')}
        </Button>
      </div>
    )
  } else if (notices.length === 0) {
    content = (
      <div className="yd-notices-empty">
        <b>{t('emptyTitle')}</b>
        <p>{t('emptyBody')}</p>
      </div>
    )
  } else {
    content = groups.map((group) => (
      <section key={group.key} className="yd-notice-group" aria-label={t(group.key)}>
        <h3 className="yd-notice-heading">{t(group.key)}</h3>
        <ul>
          {group.items.map((notice) => {
            const Icon = notice.failed ? TriangleAlert : ICONS[notice.kind]
            const assistant = notice.kind === 'support' && !notice.failed
            const inner = (
              <>
                <span
                  className="yd-notice-plate"
                  data-tone={notice.failed ? 'red' : undefined}
                  aria-hidden="true"
                >
                  <Icon size={17} strokeWidth={1.75} />
                </span>
                <span className="yd-notice-text">
                  <b>{title(notice)}</b>
                  {body(notice) ? <small>{body(notice)}</small> : null}
                  <time dateTime={notice.createdAt}>{when(notice)}</time>
                </span>
                {assistant ? (
                  <span className="yd-notice-dot" data-kind="assistant">
                    <span className="yd-sr">{t('assistant')}</span>
                  </span>
                ) : null}
                {notice.unread ? (
                  <span className="yd-notice-dot">
                    <span className="yd-sr">{t('unread')}</span>
                  </span>
                ) : null}
              </>
            )
            const read = () => {
              if (notice.unread) onRead(notice.id)
            }
            return (
              <li key={notice.id}>
                {notice.href ? (
                  <Link
                    href={notice.href}
                    className="yd-notice"
                    data-unread={notice.unread}
                    onClick={() => {
                      read()
                      onOpenChange(false)
                    }}
                  >
                    {inner}
                  </Link>
                ) : notice.unread ? (
                  <button type="button" className="yd-notice" data-unread="true" onClick={read}>
                    {inner}
                  </button>
                ) : (
                  <div className="yd-notice">{inner}</div>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    ))
  }

  return (
    <div className="yd-notices">
      <div className="yd-notices-head">
        {showTitle ? <h2>{t('title')}</h2> : <span />}
        {unreadCount > 0 ? (
          <Button tone="text" size="sm" loading={Boolean(markingAll)} onClick={onMarkAll}>
            {t('markAll')}
          </Button>
        ) : null}
      </div>
      {content}
    </div>
  )
}
