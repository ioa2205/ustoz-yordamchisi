'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { CalendarDays, House, Library, Plus, Users, type LucideIcon } from 'lucide-react'
import { routes } from '@/lib/routes'
import { destinationOf, type Destination } from './NavLinks'

const ICONS: Record<Destination, LucideIcon> = {
  today: House,
  week: CalendarDays,
  classes: Users,
  library: Library,
}

/**
 * Phones only (CSS hides it from 760px): Today, Week, the raised centre +
 * that opens the hub in create mode, Classes and Library.
 */
export function BottomBar({
  pathname,
  onCreate,
}: {
  pathname: string
  onCreate: () => void
}) {
  const t = useTranslations('app.shell')
  const current = destinationOf(pathname)

  const tab = (key: Destination, href: string) => {
    const Icon = ICONS[key]
    return (
      <Link
        key={key}
        href={href}
        prefetch={false}
        className="yd-tab"
        aria-current={current === key ? 'page' : undefined}
      >
        <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
        <span>{t(`nav.${key}`)}</span>
      </Link>
    )
  }

  return (
    <nav className="yd-bottom" aria-label={t('nav.label')}>
      {tab('today', routes.today())}
      {tab('week', routes.week())}
      <button type="button" className="yd-tab-plus" aria-haspopup="dialog" onClick={onCreate}>
        <Plus size={24} strokeWidth={2} aria-hidden="true" />
        <span className="yd-sr">{t('create')}</span>
      </button>
      {tab('classes', routes.classes())}
      {tab('library', routes.library())}
    </nav>
  )
}
