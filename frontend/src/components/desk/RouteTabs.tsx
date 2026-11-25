'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, type ReactNode } from 'react'
import { cx } from '@/lib/cx'

export interface RouteTab {
  href: string
  label: string
  icon?: ReactNode
  exact?: boolean | undefined
}

/** Pill tabs as route links with `aria-current="page"`; scrolls horizontally on phones. */
export function RouteTabs({
  items,
  label,
  className,
  currentHref,
}: {
  items: RouteTab[]
  label: string
  className?: string | undefined
  currentHref?: string
}) {
  const pathname = usePathname() ?? ''
  const active = useRef<HTMLAnchorElement>(null)

  const isActive = (tab: RouteTab) => {
    if (currentHref !== undefined) return tab.href === currentHref
    const href = tab.href.split('?')[0] ?? ''
    return tab.exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
  }

  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [pathname, currentHref])

  return (
    <nav className={cx('yd-rtabs', className)} aria-label={label}>
      {items.map((tab) => {
        const on = isActive(tab)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            ref={on ? active : undefined}
            aria-current={on ? 'page' : undefined}
            scroll={false}
          >
            {tab.icon}
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
