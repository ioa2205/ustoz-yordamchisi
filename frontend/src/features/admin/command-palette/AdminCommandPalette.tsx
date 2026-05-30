'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { LogOut, Search, User as UserIcon } from 'lucide-react'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  Dialog,
  DialogContent,
  DialogTitle,
} from '@app/ui'
import { adminApi } from '../api/client'
import { adminNavFlat } from '../config/navigation'
import { useAdminPermissions } from '../auth/use-admin-permissions'
import { useImpersonation, useImpersonationContext } from '../impersonation/use-impersonation'
import { useDebounce } from '../lib/use-debounce'
import { useAdminCommandStore } from './store'

export function AdminCommandPalette() {
  const open = useAdminCommandStore((s) => s.open)
  const setOpen = useAdminCommandStore((s) => s.setOpen)
  const t = useTranslations('admin')
  const router = useRouter()
  const { can, userId } = useAdminPermissions()
  const impersonation = useImpersonationContext()
  const { end } = useImpersonation()

  const [query, setQuery] = useState('')
  const debouncedQ = useDebounce(query, 200)

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  const go = (href: string) => {
    setOpen(false)
    router.push(href)
  }

  const userSearch = useQuery({
    queryKey: ['admin', 'command', 'users', debouncedQ],
    enabled: open && debouncedQ.trim().length >= 2,
    queryFn: () => adminApi.users.list({ q: debouncedQ.trim(), limit: 5 }),
    meta: { silentError: true },
  })

  const recent = useQuery({
    queryKey: ['admin', 'command', 'recent', userId],
    enabled: open && Boolean(userId),
    queryFn: () => adminApi.audit.search({ adminId: userId!, limit: 10 }),
    meta: { silentError: true },
  })

  const q = query.trim().toLowerCase()
  const navItems = adminNavFlat
    .filter((item) => !item.permission || can(item.permission))
    .filter((item) => !q || t(`nav.${item.key}`).toLowerCase().includes(q))

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden p-0 shadow-soft">
        <DialogTitle className="sr-only">{t('palette.title')}</DialogTitle>
        <Command shouldFilter={false}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder={t('palette.placeholder')}
          />
          <CommandList>
            <CommandEmpty>{t('palette.empty')}</CommandEmpty>

            {debouncedQ.trim().length >= 2 && (
              <CommandGroup heading={t('palette.jumpToUser')}>
                {(userSearch.data?.data ?? []).map((u) => (
                  <CommandItem
                    key={u.id}
                    value={`user-${u.id}`}
                    onSelect={() => go(`/admin/users?focus=${u.id}`)}
                  >
                    <UserIcon className="size-4 opacity-60" />
                    <span className="truncate">{u.fullName}</span>
                    <span className="ml-2 truncate text-xs text-muted-foreground">{u.email}</span>
                  </CommandItem>
                ))}
                {userSearch.isFetching && (
                  <CommandItem value="user-loading" disabled>
                    <Search className="size-4 opacity-60" />
                    {t('palette.searching')}
                  </CommandItem>
                )}
              </CommandGroup>
            )}

            {impersonation && (
              <>
                <CommandSeparator />
                <CommandGroup heading={t('palette.quickActions')}>
                  <CommandItem
                    value="end-impersonation"
                    onSelect={() => {
                      setOpen(false)
                      end.mutate()
                    }}
                  >
                    <LogOut className="size-4 opacity-60" />
                    {t('impersonation.end')}
                  </CommandItem>
                </CommandGroup>
              </>
            )}

            <CommandSeparator />
            <CommandGroup heading={t('palette.navigate')}>
              {navItems.map((item) => (
                <CommandItem
                  key={item.key}
                  value={`nav-${item.key}`}
                  onSelect={() => go(item.href)}
                >
                  <item.icon className="size-4 opacity-60" />
                  {t(`nav.${item.key}`)}
                </CommandItem>
              ))}
            </CommandGroup>

            {(recent.data?.data?.length ?? 0) > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup heading={t('palette.recentActions')}>
                  {(recent.data?.data ?? []).map((entry) => (
                    <CommandItem
                      key={entry.id}
                      value={`recent-${entry.id}`}
                      onSelect={() => go(`/admin/audit?focus=${entry.id}`)}
                    >
                      <ScrollDot />
                      <span className="truncate">
                        {t.has(`auditActions.${entry.action}`)
                          ? t(`auditActions.${entry.action}`)
                          : entry.action}
                      </span>
                      {entry.targetId && (
                        <span className="ml-2 truncate text-xs text-muted-foreground">
                          {entry.targetType}:{entry.targetId.slice(0, 8)}
                        </span>
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}

function ScrollDot() {
  return <span className="size-2 rounded-full bg-[var(--accent)]" aria-hidden />
}
