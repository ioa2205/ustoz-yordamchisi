'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { cx } from '@/lib/cx'

export interface RouteTab {
  href: string
  label: string
  exact?: boolean | undefined
}

/** Pill tabs as route links with `aria-current="page"`; scrolls horizontally on phones. */
export function RouteTabs({
  items,
  label,
  className,
}: {
  items: RouteTab[]
  label: string
  className?: string | undefined
}) {
  const pathname = usePathname() ?? ''
  const active = useRef<HTMLAnchorElement>(null)

  const isActive = (tab: RouteTab) => {
    const href = tab.href.split('?')[0] ?? ''
    return tab.exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
  }

  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [pathname])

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
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
