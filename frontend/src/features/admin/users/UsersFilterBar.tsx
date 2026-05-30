'use client'

import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@app/ui'
import { SavedViewsMenu } from '../saved-views/SavedViewsMenu'
import { useDebounce } from '../lib/use-debounce'
import type { Role, UserListQuery, UserStatus } from '../api/types'

const ALL = '__all__'
const ROLES: Role[] = ['TEACHER', 'STUDENT', 'SUPPORT', 'OPS', 'PRODUCT_VIEWER', 'SECURITY', 'ADMIN', 'SUPERADMIN']
const STATUSES: UserStatus[] = ['ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION', 'DEACTIVATED']

/** Set or remove a filter field without assigning `undefined` (exactOptionalPropertyTypes). */
function withField<K extends keyof UserListQuery>(
  base: UserListQuery,
  key: K,
  value: UserListQuery[K] | undefined,
): UserListQuery {
  const next: UserListQuery = { ...base }
  if (value === undefined) delete next[key]
  else next[key] = value
  return next
}

export function UsersFilterBar({
  filters,
  onChange,
}: {
  filters: UserListQuery
  onChange: (next: UserListQuery) => void
}) {
  const t = useTranslations('admin')
  const [search, setSearch] = useState(filters.q ?? '')
  const debounced = useDebounce(search, 250)

  // Push debounced search up; keep local in sync when filters reset externally
  // (e.g. loading a saved view).
  useEffect(() => {
    if ((filters.q ?? '') !== debounced) onChange(withField(filters, 'q', debounced || undefined))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  useEffect(() => {
    setSearch(filters.q ?? '')
  }, [filters.q])

  return (
    <div className="sticky top-14 z-20 flex flex-wrap items-center gap-2 border-b border-border/60 bg-background/80 px-1 py-3 backdrop-blur">
      <div className="relative min-w-48 flex-1">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('users.searchPlaceholder')}
          className="pl-8"
          aria-label={t('users.searchPlaceholder')}
        />
      </div>

      <Select
        value={filters.role ?? ALL}
        onValueChange={(v) => onChange(withField(filters, 'role', v === ALL ? undefined : (v as Role)))}
      >
        <SelectTrigger className="w-40" aria-label={t('users.filterRole')}>
          <SelectValue placeholder={t('users.filterRole')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t('users.allRoles')}</SelectItem>
          {ROLES.map((r) => (
            <SelectItem key={r} value={r}>
              {t.has(`roles.${r}`) ? t(`roles.${r}`) : r}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={filters.status ?? ALL}
        onValueChange={(v) => onChange(withField(filters, 'status', v === ALL ? undefined : (v as UserStatus)))}
      >
        <SelectTrigger className="w-40" aria-label={t('users.filterStatus')}>
          <SelectValue placeholder={t('users.filterStatus')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t('users.allStatuses')}</SelectItem>
          {STATUSES.map((s) => (
            <SelectItem key={s} value={s}>
              {t(`userStatus.${s}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <SavedViewsMenu
        kind="users"
        currentFilter={filters as Record<string, unknown>}
        onLoad={(f) => onChange(f as UserListQuery)}
      />
    </div>
  )
}
