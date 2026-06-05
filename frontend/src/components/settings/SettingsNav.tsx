'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { cn } from '@app/ui'

const SECTIONS = [
  { href: '/settings/profile', key: 'profileTitle' },
  { href: '/settings/appearance', key: 'appearanceTitle' },
  { href: '/settings/notifications', key: 'notificationsTitle' },
  { href: '/settings/security', key: 'securityTitle' },
  { href: '/settings/integrations', key: 'integrationsTitle' },
] as const

/**
 * The settings sub-nav, mirroring the classroom workspace tabs so the two
 * tabbed surfaces read identically: an accent underline on the active section.
 */
export function SettingsNav() {
  const t = useTranslations('settings')
  const pathname = usePathname()

  return (
    <nav className="-mt-1 flex gap-1 overflow-x-auto border-b border-border" aria-label="Settings sections">
      {SECTIONS.map((section) => {
        const active = pathname.startsWith(section.href)
        return (
          <Link
            key={section.href}
            href={section.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              '-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
              active
                ? 'border-accent text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t(section.key)}
          </Link>
        )
      })}
    </nav>
  )
}
