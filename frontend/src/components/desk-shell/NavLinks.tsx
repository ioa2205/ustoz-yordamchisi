'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { routes } from '@/lib/routes'

export type Destination = 'today' | 'week' | 'classes' | 'library'

const within = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`)

/** Which of the four destinations a path belongs to (§10 P5), or none. */
export function destinationOf(pathname: string): Destination | null {
  if (pathname === '/app') return 'today'
  if (within(pathname, '/app/week')) return 'week'
  if (within(pathname, '/app/classes') || within(pathname, '/app/students')) return 'classes'
  if (within(pathname, '/app/library') || within(pathname, '/app/create')) return 'library'
  return null
}

export const DESTINATIONS: readonly { key: Destination; href: string }[] = [
  { key: 'today', href: routes.today() },
  { key: 'week', href: routes.week() },
  { key: 'classes', href: routes.classes() },
  { key: 'library', href: routes.library() },
]

/** The four destinations as pills in the top bar. */
export function NavLinks({ pathname }: { pathname: string }) {
  const t = useTranslations('app.shell.nav')
  const current = destinationOf(pathname)
  return (
    <nav className="yd-nav" aria-label={t('label')}>
      {DESTINATIONS.map(({ key, href }) => (
        <Link
          key={key}
          href={href}
          className="yd-nav-link"
          aria-current={current === key ? 'page' : undefined}
        >
          {t(key)}
        </Link>
      ))}
    </nav>
  )
}
