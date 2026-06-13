'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Bell, Palette, Plug, ShieldCheck, User, type LucideIcon } from 'lucide-react'
import { cn } from '@app/ui'

const SECTIONS: { href: string; key: string; Icon: LucideIcon }[] = [
  { href: '/settings/profile', key: 'profileTitle', Icon: User },
  { href: '/settings/appearance', key: 'appearanceTitle', Icon: Palette },
  { href: '/settings/notifications', key: 'notificationsTitle', Icon: Bell },
  { href: '/settings/security', key: 'securityTitle', Icon: ShieldCheck },
  { href: '/settings/integrations', key: 'integrationsTitle', Icon: Plug },
]

/**
 * The settings section nav. A sticky vertical rail at ≥lg, and a horizontally
 * scrollable row of pills below it — so it reads as a calm sidebar on desktop
 * and a thumb-friendly segmented control on mobile. The active section is marked
 * with the switchable accent (coral stays reserved for AI).
 */
export function SettingsNav({ activePathname }: { activePathname?: string } = {}) {
  const t = useTranslations('settings')
  const realPathname = usePathname()
  // `activePathname` lets the dev preview drive the active-section highlight
  // without real navigation; in the app it falls back to the live route.
  const pathname = activePathname ?? realPathname

  return (
    <nav
      aria-label="Settings sections"
      className="flex gap-1.5 overflow-x-auto pb-1 lg:sticky lg:top-6 lg:flex-col lg:gap-1 lg:self-start lg:overflow-visible lg:pb-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {SECTIONS.map(({ href, key, Icon }) => {
        const active = pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'group inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:min-h-0 lg:w-full lg:rounded-lg lg:py-2.5',
              active
                ? 'bg-accent-100 text-accent-900 dark:bg-accent-900/30 dark:text-accent-50'
                : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
            )}
          >
            <Icon
              className={cn(
                'size-[1.15rem] shrink-0 transition-colors',
                active
                  ? 'text-accent-700 dark:text-accent-200'
                  : 'text-muted-foreground group-hover:text-foreground',
              )}
              aria-hidden
            />
            <span className="whitespace-nowrap">{t(key)}</span>
          </Link>
        )
      })}
    </nav>
  )
}
