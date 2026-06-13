'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { cn } from '@app/ui'
import { adminNav } from '../config/navigation'
import { useAdminPermissions } from '../auth/use-admin-permissions'

/**
 * The permission-filtered, grouped admin navigation — shared verbatim by the
 * desktop glass rail ({@link AdminSidebar}) and the mobile "More" sheet
 * ({@link AdminMobileNav}) so both stay in lockstep. Active treatment mirrors the
 * teacher app's rail (left accent bar + indigo tint) for one coherent product.
 */
export function AdminNavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const t = useTranslations('admin')
  const { can } = useAdminPermissions()

  return (
    <nav aria-label={t('nav.sidebarLabel')} className="flex flex-col gap-5">
      {adminNav.map((group) => {
        const items = group.items.filter((i) => !i.permission || can(i.permission))
        if (items.length === 0) return null
        return (
          <div key={group.key} className="space-y-1.5">
            <p className="px-3 font-mono text-[0.65rem] uppercase tracking-[0.22em] text-muted-foreground">
              {t(`navGroups.${group.key}`)}
            </p>
            <ul className="space-y-1">
              {items.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(item.href + '/')
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      {...(onNavigate ? { onClick: onNavigate } : {})}
                      className={cn(
                        'group relative flex h-11 items-center gap-3 rounded-lg px-3 text-label font-medium text-muted-foreground outline-none transition-[color,background-color,transform] duration-150 ease-standard hover:bg-accent-50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-safe:active:scale-[0.98]',
                        active &&
                          'bg-accent-100 text-accent-900 hover:bg-accent-100 hover:text-accent-900',
                      )}
                    >
                      {active ? (
                        <span
                          aria-hidden
                          className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-accent"
                        />
                      ) : null}
                      <item.icon
                        className={cn(
                          'size-[1.125rem] shrink-0 transition-colors',
                          active
                            ? 'text-accent-700'
                            : 'text-muted-foreground group-hover:text-foreground',
                        )}
                        aria-hidden
                      />
                      <span className="truncate">{t(`nav.${item.key}`)}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}
