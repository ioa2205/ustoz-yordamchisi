'use client'

import { useGoogleCalendarStatus } from '@/features/integrations/google-calendar-hooks'
import type { CalendarConnection } from './CalendarStatus'
import { IntegrationsContent } from './IntegrationsContent'

export function IntegrationsView() {
  const status = useGoogleCalendarStatus()
  const connection: CalendarConnection = status.data
    ? status.data.connected ? 'connected' : 'notConnected'
    : status.isError ? 'statusUnavailable' : 'checking'
  return <IntegrationsContent connection={connection} />
}
