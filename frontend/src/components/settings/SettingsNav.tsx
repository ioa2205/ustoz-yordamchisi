'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Bell, Palette, Plug, ShieldCheck, User, type LucideIcon } from 'lucide-react'
import { routes } from '@/lib/routes'

const SECTIONS: { href: string; key: string; Icon: LucideIcon }[] = [
  { href: routes.settings('profile'), key: 'profileTitle', Icon: User },
  { href: routes.settings('preferences'), key: 'appearanceTitle', Icon: Palette },
  { href: routes.settings('notifications'), key: 'notificationsTitle', Icon: Bell },
  { href: routes.settings('security'), key: 'securityTitle', Icon: ShieldCheck },
  { href: routes.settings('integrations'), key: 'integrationsTitle', Icon: Plug },
]

/**
 * The settings sections: a list beside the page on a desk, a row of capsules
 * above it on a phone. The current one wears the rail's indigo capsule.
 */
export function SettingsNav({ activePathname }: { activePathname?: string } = {}) {
  const t = useTranslations('settings')
  const realPathname = usePathname() ?? ''
  // The dev preview drives the highlight without navigating.
  const pathname = activePathname ?? realPathname

  return (
    <nav className="ua-snav ua-in" aria-label={t('navLabel')}>
      {SECTIONS.map(({ href, key, Icon }) => {
        const active = pathname.startsWith(href)
        return (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined}>
            <Icon size={19} aria-hidden="true" />
            {t(key)}
          </Link>
        )
      })}
    </nav>
  )
}
