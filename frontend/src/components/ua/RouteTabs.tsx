'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

export interface RouteTab {
  href: string
  label: string
  /** Match the path exactly (the workspace's first tab). */
  exact?: boolean | undefined
}

/**
 * The sections of one workspace (a class, a pupil) as links under the title:
 * an indigo underline marks where you are, with no rule underneath. On a
 * phone the row scrolls, and the current tab is kept in view.
 */
export function RouteTabs({ items, label }: { items: RouteTab[]; label: string }) {
  const pathname = usePathname() ?? ''
  const active = useRef<HTMLAnchorElement>(null)

  const isActive = (tab: RouteTab) => {
    const href = tab.href.split('?')[0]!
    return tab.exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
  }

  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [pathname])

  return (
    <nav className="ua-rtabs" aria-label={label}>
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
