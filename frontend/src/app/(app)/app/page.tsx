import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { getLocale, getTranslations } from 'next-intl/server'
import { auth } from '@/lib/auth'
import { formatLongDate } from '@/lib/dates'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { TodayView } from '@/surfaces/today/TodayView'
import { partOfDay, TZ_COOKIE, wallClock } from '@/surfaces/today/today-model'

const TODAY_MESSAGES = [...SURFACE_BASE_MESSAGES, 'app.today'] as const

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.shell.nav')
  return { title: t('today') }
}

type SearchParams = Promise<{ welcome?: string | string[] }>

/**
 * Today (`/app`). The server resolves the signed-in teacher's first name and
 * `?welcome=1`. When the browser has told us its time zone (`TZ_COOKIE`), the
 * server also renders the greeting and date in that zone, so the heading paints
 * before hydration; the schedule and countdowns still wait for `useNow()`.
 */
export default async function TodayPage({ searchParams }: { searchParams: SearchParams }) {
  const [session, sp, cookieStore, locale] = await Promise.all([
    auth(),
    searchParams,
    cookies(),
    getLocale(),
  ])
  const fullName = session?.user?.fullName ?? session?.user?.name ?? null
  const firstName = fullName?.trim().split(/\s+/)[0] || null
  const rawWelcome = Array.isArray(sp.welcome) ? sp.welcome[0] : sp.welcome
  const welcome = rawWelcome === '1'

  const rawZone = cookieStore.get(TZ_COOKIE)?.value
  const wall = rawZone ? wallClock(new Date(), safeDecode(rawZone)) : null
  const initialHeader = wall
    ? { period: partOfDay(wall), date: formatLongDate(wall, locale) }
    : null

  return (
    <ClientMessages only={TODAY_MESSAGES}>
      <TodayView firstName={firstName} welcome={welcome} initialHeader={initialHeader} />
    </ClientMessages>
  )
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}
