import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { auth } from '@/lib/auth'
import { DashboardView } from '@/components/dashboard/DashboardView'
import { formatLongDate } from '@/lib/dates'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('nav')
  return { title: t('dashboard') }
}

/**
 * Today. The server resolves who is signed in and what time it is, so the
 * greeting and date paint with the page; the blocks under them fetch on the
 * client, each with its own loading, empty and error state (DashboardView).
 */
export default async function DashboardPage() {
  const [locale, session] = await Promise.all([getLocale(), auth()])
  const fullName = session?.user?.fullName ?? session?.user?.name ?? null
  // The concept greets by first name — "Xayrli tong, Madina."
  const firstName = fullName?.trim().split(/\s+/)[0] || null

  const now = new Date()
  const dateLabel = formatLongDate(now, locale)

  return (
    <DashboardView
      firstName={firstName}
      hour={now.getHours()}
      dateLabel={dateLabel}
      nowMs={now.getTime()}
    />
  )
}
