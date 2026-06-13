'use client'

import Link from 'next/link'
import { useFormatter, useTranslations } from 'next-intl'
import {
  Avatar,
  AvatarFallback,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@app/ui'
import { useAdminAudit } from '../hooks'

function initials(id: string): string {
  return id.slice(0, 2).toUpperCase()
}

export function RecentAdminActivity() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const audit = useAdminAudit({ limit: 20 })
  const rows = audit.data?.pages[0]?.data ?? []

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{t('overview.recentActivity')}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {audit.isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            {t('overview.noActivity')}
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {rows.map((entry) => (
              <li key={entry.id}>
                <Link
                  href={`/admin/audit?focus=${entry.id}`}
                  className="flex items-center gap-3 px-4 py-2 text-sm transition-colors hover:bg-accent-50/60"
                >
                  <Avatar className="size-7">
                    <AvatarFallback className="text-[10px]">{initials(entry.adminId)}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium">
                      {t.has(`auditActions.${entry.action}`)
                        ? t(`auditActions.${entry.action}`)
                        : entry.action}
                    </span>
                    {entry.targetId && (
                      <span className="ml-2 font-mono text-xs text-muted-foreground">
                        {entry.targetType}:{entry.targetId.slice(0, 8)}
                      </span>
                    )}
                  </span>
                  <time className="shrink-0 text-xs text-muted-foreground" dateTime={entry.createdAt}>
                    {format.relativeTime(new Date(entry.createdAt))}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
