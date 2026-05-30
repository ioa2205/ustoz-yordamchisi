'use client'

import { useEffect, useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useFormatter, useTranslations } from 'next-intl'
import {
  Avatar,
  AvatarFallback,
  Checkbox,
  EmptyState,
  Skeleton,
  cn,
} from '@app/ui'
import type { AdminUserListItem } from '../api/types'
import { StatusPill, RoleBadge } from './badges'
import { UserActions } from './UserActions'

const ROW_H = 56

function initials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export function UsersTable({
  rows,
  selected,
  onToggle,
  onToggleAll,
  onOpenDetail,
  isLoading,
  hasNextPage,
  fetchNextPage,
  isFetchingNextPage,
}: {
  rows: AdminUserListItem[]
  selected: Set<string>
  onToggle: (id: string) => void
  onToggleAll: () => void
  onOpenDetail: (id: string) => void
  isLoading: boolean
  hasNextPage: boolean
  fetchNextPage: () => void
  isFetchingNextPage: boolean
}) {
  const t = useTranslations('admin')
  const format = useFormatter()
  const scrollRef = useRef<HTMLDivElement>(null)

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_H,
    overscan: 12,
  })

  // Infinite scroll: prefetch the next page as the last row approaches.
  const virtualItems = virtualizer.getVirtualItems()
  const lastItem = virtualItems[virtualItems.length - 1]
  useEffect(() => {
    if (!lastItem) return
    if (lastItem.index >= rows.length - 5 && hasNextPage && !isFetchingNextPage) {
      fetchNextPage()
    }
  }, [lastItem, rows.length, hasNextPage, isFetchingNextPage, fetchNextPage])

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id))

  if (isLoading) {
    return (
      <div className="space-y-2 py-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <div className="py-16">
        <EmptyState title={t('users.emptyTitle')} description={t('users.emptyDescription')} />
      </div>
    )
  }

  return (
    <div className="rounded-md border">
      {/* Header */}
      <div
        className="grid items-center gap-3 border-b bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground"
        style={{ gridTemplateColumns: '32px 1fr 120px 120px 150px 130px 44px' }}
      >
        <Checkbox
          checked={allSelected}
          onCheckedChange={onToggleAll}
          aria-label={t('users.selectAll')}
        />
        <span>{t('users.col.user')}</span>
        <span>{t('users.col.role')}</span>
        <span>{t('users.col.status')}</span>
        <span>{t('users.col.lastActive')}</span>
        <span>{t('users.col.signup')}</span>
        <span className="sr-only">{t('users.col.actions')}</span>
      </div>

      {/* Virtualized body */}
      <div ref={scrollRef} className="max-h-[calc(100vh-280px)] overflow-auto">
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {virtualItems.map((vi) => {
            const u = rows[vi.index]
            if (!u) return null
            const isSelected = selected.has(u.id)
            return (
              <UserActions
                key={u.id}
                variant="context"
                user={{ id: u.id, fullName: u.fullName, email: u.email, status: u.status }}
                onOpenDetail={() => onOpenDetail(u.id)}
              >
              <div
                data-index={vi.index}
                className={cn(
                  'absolute left-0 grid w-full items-center gap-3 border-b px-3 text-sm transition-colors hover:bg-accent-50/40',
                  isSelected && 'bg-accent-50/60',
                )}
                style={{
                  height: ROW_H,
                  transform: `translateY(${vi.start}px)`,
                  gridTemplateColumns: '32px 1fr 120px 120px 150px 130px 44px',
                }}
              >
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => onToggle(u.id)}
                  aria-label={t('users.selectRow', { name: u.fullName })}
                />
                <button
                  type="button"
                  onClick={() => onOpenDetail(u.id)}
                  className="flex min-w-0 items-center gap-2 text-left"
                >
                  <Avatar className="size-8 shrink-0">
                    <AvatarFallback className="text-xs">{initials(u.fullName)}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{u.fullName}</span>
                    <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                  </span>
                </button>
                <span><RoleBadge role={u.role} /></span>
                <span><StatusPill status={u.status} /></span>
                <span
                  className="text-xs text-muted-foreground"
                  title={u.lastLoginAt ? format.dateTime(new Date(u.lastLoginAt), { dateStyle: 'long', timeStyle: 'short' }) : undefined}
                >
                  {u.lastLoginAt ? format.relativeTime(new Date(u.lastLoginAt)) : '—'}
                </span>
                <span className="text-xs text-muted-foreground">
                  {format.dateTime(new Date(u.createdAt), { dateStyle: 'medium' })}
                </span>
                <UserActions
                  user={{ id: u.id, fullName: u.fullName, email: u.email, status: u.status }}
                  onOpenDetail={() => onOpenDetail(u.id)}
                />
              </div>
              </UserActions>
            )
          })}
        </div>
        {isFetchingNextPage && (
          <div className="p-3 text-center text-xs text-muted-foreground">{t('users.loadingMore')}</div>
        )}
      </div>
    </div>
  )
}
