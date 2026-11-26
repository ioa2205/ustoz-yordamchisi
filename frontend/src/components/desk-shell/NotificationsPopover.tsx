'use client'

import { useEffect, useRef, useState, type ComponentType } from 'react'
import { useTranslations } from 'next-intl'
import { Bell } from 'lucide-react'
import { IconButton } from '@/components/desk/IconButton'
import type { Notice } from '@/components/notifications/notice-model'
import type { NotificationsPanelProps } from './NotificationsPanel'

export type NotificationsStatus = 'loading' | 'error' | 'ready'

export interface NotificationsViewProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  notices: Notice[]
  unreadCount: number
  status: NotificationsStatus
  onRetry: () => void
  onRead: (id: string) => void
  onMarkAll: () => void
  markingAll?: boolean | undefined
  /** Fixed clock for previews; the panel takes `Date.now()` when it opens. */
  now?: number | undefined
}

let cachedPanel: ComponentType<NotificationsPanelProps> | null = null
let pendingPanel: Promise<ComponentType<NotificationsPanelProps>> | null = null

function loadNotificationsPanel(): Promise<ComponentType<NotificationsPanelProps>> {
  if (cachedPanel) return Promise.resolve(cachedPanel)
  pendingPanel ??= import('./NotificationsPanel').then((mod) => {
    cachedPanel = mod.NotificationsPanel
    return mod.NotificationsPanel
  })
  return pendingPanel
}

/**
 * The bell and what it opens: loads `NotificationsPanel` (Popover/Sheet) on
 * first open so idle pages do not parse those Radix chunks up front.
 */
export function NotificationsPopover(props: NotificationsViewProps) {
  const t = useTranslations('app')
  const { open, onOpenChange, unreadCount } = props
  const [PanelImpl, setPanelImpl] = useState<ComponentType<NotificationsPanelProps> | null>(
    () => cachedPanel,
  )
  const bellRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open || PanelImpl) return
    let cancelled = false
    void loadNotificationsPanel().then((Comp) => {
      if (!cancelled) setPanelImpl(() => Comp)
    })
    return () => {
      cancelled = true
    }
  }, [open, PanelImpl])

  if (PanelImpl) {
    return <PanelImpl {...props} bellRef={bellRef} />
  }

  return (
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
      onClick={() => {
        onOpenChange(!open)
        void loadNotificationsPanel().then((Comp) => setPanelImpl(() => Comp))
      }}
    />
  )
}
