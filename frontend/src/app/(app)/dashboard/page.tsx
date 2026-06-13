import { getLocale } from 'next-intl/server'
import { auth } from '@/lib/auth'
import { DashboardView } from '@/components/dashboard/DashboardView'

/**
 * Dashboard (Phase 3 — Daylight flagship). The server resolves the identity +
 * time bits so the serif greeting paints instantly with no loading flash; the
 * data widgets fetch client-side via {@link DashboardView} so each gets its own
 * skeleton / empty / error+retry state. Data sources and query keys are
 * unchanged from before (calendar events, classrooms, library).
 */
export default async function DashboardPage() {
  const [locale, session] = await Promise.all([getLocale(), auth()])
  const fullName = session?.user?.fullName ?? session?.user?.name ?? null

  const now = new Date()
  const dateLabel = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now)

  return (
    <DashboardView
      fullName={fullName}
      hour={now.getHours()}
      dateLabel={dateLabel}
      nowMs={now.getTime()}
    />
  )
}
