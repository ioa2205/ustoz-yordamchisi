import { useTranslations } from 'next-intl'
import { Chip } from '@/components/desk'

export type CalendarConnection = 'checking' | 'connected' | 'notConnected' | 'statusUnavailable'

export function CalendarStatus({ connection }: { connection: CalendarConnection }) {
  const t = useTranslations('app.settings.googleCalendar')
  return (
    <Chip tone={connection === 'connected' ? 'green' : 'neutral'} dot>
      {t(connection)}
    </Chip>
  )
}
