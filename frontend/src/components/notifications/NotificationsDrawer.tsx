'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Bell, Check, CheckCheck, Loader2 } from 'lucide-react'
import type { NotificationItem } from '@app/types'
import {
  Button,
  EmptyState,
  ScrollArea,
  Separator,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  cn,
} from '@app/ui'
import { useUiStore } from '@/stores/ui-store'
import {
  useNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from '@/lib/notifications/use-notifications'

export function NotificationsDrawer() {
  const open = useUiStore((s) => s.notificationsDrawerOpen)
  const setOpen = useUiStore((s) => s.setNotificationsDrawerOpen)
  const router = useRouter()
  const t = useTranslations('common')

  const { data, isLoading } = useNotifications({ limit: 30 })
  const markRead = useMarkNotificationRead()
  const markAll = useMarkAllNotificationsRead()

  const items = data?.items ?? []
  const unreadCount = data?.unreadCount ?? 0

  function handleClick(item: NotificationItem): void {
    if (!item.readAt) markRead.mutate({ id: item.id })
    const href = typeof item.payload?.href === 'string' ? item.payload.href : null
    if (href) {
      setOpen(false)
      router.push(href)
    }
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Bell className="size-4" />
            {t('notifications')}
            {unreadCount > 0 ? (
              <span className="ml-1 rounded-full bg-accent-600 px-2 py-0.5 text-xs font-medium text-white">
                {unreadCount}
              </span>
            ) : null}
          </SheetTitle>
          <SheetDescription>{t('notificationsDescription')}</SheetDescription>
        </SheetHeader>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {items.length} {items.length === 1 ? t('item') : t('items')}
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={unreadCount === 0 || markAll.isPending}
            onClick={() => markAll.mutate()}
          >
            <CheckCheck className="mr-1 size-3" />
            {t('markAllRead')}
          </Button>
        </div>

        <Separator className="my-3" />

        <ScrollArea className="h-[calc(100vh-12rem)] pr-3">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title={t('noNotificationsTitle')}
              description={t('noNotificationsBody')}
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleClick(item)}
                    className={cn(
                      'flex w-full flex-col gap-1 rounded-lg border border-border p-3 text-left transition-colors',
                      'hover:border-border-strong hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      !item.readAt && 'border-accent-200 bg-accent-50 hover:border-accent-300',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium">{item.title}</span>
                      {!item.readAt ? (
                        <span className="mt-1 size-2 shrink-0 rounded-full bg-accent-600" aria-label="unread" />
                      ) : (
                        <Check className="mt-0.5 size-3 shrink-0 text-muted-foreground" aria-label="read" />
                      )}
                    </div>
                    {item.body ? (
                      <p className="text-xs text-muted-foreground">{item.body}</p>
                    ) : null}
                    <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}

function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime()
  const now = Date.now()
  const diff = Math.max(0, now - then)
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (diff < minute) return 'just now'
  if (diff < hour) return `${Math.floor(diff / minute)}m ago`
  if (diff < day) return `${Math.floor(diff / hour)}h ago`
  return `${Math.floor(diff / day)}d ago`
}
