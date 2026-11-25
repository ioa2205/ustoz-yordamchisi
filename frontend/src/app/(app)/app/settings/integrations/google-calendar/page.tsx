import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { GoogleCalendarView } from '@/surfaces/settings/GoogleCalendarView'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.settings.googleCalendar')
  return { title: t('title') }
}

export default async function GoogleCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[]; code?: string | string[] }>
}) {
  const { status, code } = await searchParams
  return (
    <GoogleCalendarView
      callback={status === 'connected' || status === 'error' ? status : null}
      code={typeof code === 'string' ? code : null}
    />
  )
}
