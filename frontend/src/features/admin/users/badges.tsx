'use client'

import { useTranslations } from 'next-intl'
import { Badge, cn } from '@app/ui'
import type { Role, UserStatus } from '../api/types'

const STATUS_TONE: Record<UserStatus, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  SUSPENDED: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  PENDING_VERIFICATION: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  DEACTIVATED: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
}

export function StatusPill({ status }: { status: UserStatus }) {
  const t = useTranslations('admin')
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        STATUS_TONE[status],
      )}
    >
      {t(`userStatus.${status}`)}
    </span>
  )
}

export function RoleBadge({ role }: { role: Role }) {
  const t = useTranslations('admin')
  return (
    <Badge variant="outline" className="font-normal">
      {t.has(`roles.${role}`) ? t(`roles.${role}`) : role}
    </Badge>
  )
}
