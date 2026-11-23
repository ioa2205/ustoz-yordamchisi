import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { auth } from '@/lib/auth'
import { TodayView } from '@/surfaces/today/TodayView'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.shell.nav')
  return { title: t('today') }
}

type SearchParams = Promise<{ welcome?: string | string[] }>

/**
 * Today (`/app`). The server resolves only the signed-in teacher's first name
 * and `?welcome=1`; all clock-dependent greeting, schedule and countdown UI
 * waits for `useNow()` on the client so UTC servers never disagree with UTC+5.
 */
export default async function TodayPage({ searchParams }: { searchParams: SearchParams }) {
  const [session, sp] = await Promise.all([auth(), searchParams])
  const fullName = session?.user?.fullName ?? session?.user?.name ?? null
  const firstName = fullName?.trim().split(/\s+/)[0] || null
  const rawWelcome = Array.isArray(sp.welcome) ? sp.welcome[0] : sp.welcome
  const welcome = rawWelcome === '1'

  return <TodayView firstName={firstName} welcome={welcome} />
}
