'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { cn } from '@app/ui'
import { adminNav } from '../config/navigation'
import { useAdminPermissions } from '../auth/use-admin-permissions'

export function AdminSidebar() {
  const pathname = usePathname()
  const t = useTranslations('admin')
  const { can } = useAdminPermissions()

  return (
    <nav
      aria-label={t('nav.sidebarLabel')}
      className="hidden w-60 shrink-0 border-r border-border/60 bg-background/40 px-3 py-4 md:block"
    >
      <div className="space-y-5">
        {adminNav.map((group) => {
          const items = group.items.filter((i) => !i.permission || can(i.permission))
          if (items.length === 0) return null
          return (
            <div key={group.key}>
              <p className="px-2 pb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t(`navGroups.${group.key}`)}
              </p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(item.href + '/')
                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors',
                          active
                            ? 'bg-accent-50 font-medium text-accent-700'
                            : 'text-foreground/80 hover:bg-accent-50/60 hover:text-foreground',
                        )}
                      >
                        <item.icon className="size-4 shrink-0" aria-hidden />
                        {t(`nav.${item.key}`)}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
    </nav>
  )
}
