'use client'

import { useEffect, useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useFormatter, useTranslations } from 'next-intl'
import {
  Avatar,
  AvatarFallback,
  Button,
  Checkbox,
  EmptyState,
  Skeleton,
  cn,
} from '@app/ui'
import type { AdminUserListItem } from '../api/types'
import { StatusPill, RoleBadge } from './badges'
import { UserActions } from './UserActions'

const ROW_H = 56
const GRID = '32px minmax(0,1fr) 120px 120px 150px 130px 44px'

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
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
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

  const relative = (iso: string | null) =>
    iso ? format.relativeTime(new Date(iso)) : '—'

  return (
    <>
      {/* Desktop: hairline virtualized table with a sticky header column set. */}
      <div className="hidden overflow-hidden rounded-lg border border-border lg:block">
        <div
          className="grid items-center gap-3 border-b border-border bg-secondary/60 px-3 py-2.5 text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground"
          style={{ gridTemplateColumns: GRID }}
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

        <div ref={scrollRef} className="max-h-[calc(100vh-300px)] overflow-auto">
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
                      'absolute left-0 grid w-full items-center gap-3 border-b border-border px-3 text-sm transition-colors hover:bg-secondary/50',
                      isSelected && 'bg-accent-50',
                    )}
                    style={{
                      height: ROW_H,
                      transform: `translateY(${vi.start}px)`,
                      gridTemplateColumns: GRID,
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
                        <span className="block truncate text-xs text-muted-foreground">
                          {u.email}
                        </span>
                      </span>
                    </button>
                    <span>
                      <RoleBadge role={u.role} />
                    </span>
                    <span>
                      <StatusPill status={u.status} />
                    </span>
                    <span
                      className="text-xs text-muted-foreground"
                      title={
                        u.lastLoginAt
                          ? format.dateTime(new Date(u.lastLoginAt), {
                              dateStyle: 'long',
                              timeStyle: 'short',
                            })
                          : undefined
                      }
                    >
                      {relative(u.lastLoginAt)}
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
            <div className="p-3 text-center text-xs text-muted-foreground">
              {t('users.loadingMore')}
            </div>
          )}
        </div>
      </div>

      {/* Mobile: per-user cards — readable identity, pills, and a reachable menu. */}
      <ul className="space-y-2.5 lg:hidden">
        {rows.map((u) => {
          const isSelected = selected.has(u.id)
          return (
            <li
              key={u.id}
              className={cn(
                'rounded-lg border border-border bg-card p-3 transition-colors',
                isSelected && 'border-accent-300 bg-accent-50',
              )}
            >
              <div className="flex items-start gap-3">
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => onToggle(u.id)}
                  aria-label={t('users.selectRow', { name: u.fullName })}
                  className="mt-1.5"
                />
                <button
                  type="button"
                  onClick={() => onOpenDetail(u.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <Avatar className="size-9 shrink-0">
                    <AvatarFallback className="text-xs">{initials(u.fullName)}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{u.fullName}</span>
                    <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                  </span>
                </button>
                <UserActions
                  user={{ id: u.id, fullName: u.fullName, email: u.email, status: u.status }}
                  onOpenDetail={() => onOpenDetail(u.id)}
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <RoleBadge role={u.role} />
                <StatusPill status={u.status} />
                <span className="ml-auto text-xs text-muted-foreground">{relative(u.lastLoginAt)}</span>
              </div>
            </li>
          )
        })}
        {hasNextPage && (
          <li>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
            >
              {isFetchingNextPage ? t('users.loadingMore') : t('drawer.loadMore')}
            </Button>
          </li>
        )}
      </ul>
    </>
  )
}
