import { Suspense } from 'react'
import { GoogleCalendarSettings } from '@/components/settings/GoogleCalendarSettings'

export const dynamic = 'force-dynamic'

export default function GoogleCalendarSettingsPage() {
  return (
    <Suspense fallback={null}>
      <GoogleCalendarSettings />
    </Suspense>
  )
}
