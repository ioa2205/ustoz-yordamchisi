'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Reveal } from '@/lib/motion'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { useAdminUsers } from '../hooks'
import type { UserListQuery } from '../api/types'
import { UsersFilterBar } from './UsersFilterBar'
import { UsersTable } from './UsersTable'
import { BulkActionsBar } from './BulkActionsBar'
import { UserDetailDrawer } from './UserDetailDrawer'

export function UsersPageClient() {
  const t = useTranslations('admin')
  const searchParams = useSearchParams()
  const [filters, setFilters] = useState<UserListQuery>({})
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [drawerId, setDrawerId] = useState<string | null>(null)

  // Deep-link from the command palette: /admin/users?focus=<id>
  useEffect(() => {
    const focus = searchParams.get('focus')
    if (focus) setDrawerId(focus)
  }, [searchParams])

  const query = useAdminUsers(filters)
  const rows = useMemo(() => query.data?.pages.flatMap((p) => p.data) ?? [], [query.data])

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const toggleAll = () =>
    setSelected((prev) => {
      const allSelected = rows.length > 0 && rows.every((r) => prev.has(r.id))
      return allSelected ? new Set() : new Set(rows.map((r) => r.id))
    })

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <Reveal>
        <AdminPageHeader eyebrow={t('navGroups.people')} title={t('users.title')} />
      </Reveal>

      <UsersFilterBar filters={filters} onChange={(next) => setFilters(next)} />

      <div>
        <UsersTable
          rows={rows}
          selected={selected}
          onToggle={toggle}
          onToggleAll={toggleAll}
          onOpenDetail={(id) => setDrawerId(id)}
          isLoading={query.isLoading}
          hasNextPage={Boolean(query.hasNextPage)}
          fetchNextPage={query.fetchNextPage}
          isFetchingNextPage={query.isFetchingNextPage}
        />
      </div>

      <BulkActionsBar selectedIds={[...selected]} onClear={() => setSelected(new Set())} />

      <UserDetailDrawer
        userId={drawerId}
        open={drawerId !== null}
        onOpenChange={(open) => !open && setDrawerId(null)}
      />
    </div>
  )
}
