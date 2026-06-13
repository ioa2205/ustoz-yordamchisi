import { Suspense } from 'react'
import { getTranslations } from 'next-intl/server'
import { SettingsPageShell } from '@/components/settings/SettingsCard'
import { GoogleCalendarSettings } from '@/components/settings/GoogleCalendarSettings'

export const dynamic = 'force-dynamic'

export default async function GoogleCalendarSettingsPage() {
  const t = await getTranslations('settings')
  return (
    <SettingsPageShell title={t('googleCalendar.title')} description={t('integrationsDescription')}>
      <Suspense fallback={null}>
        <GoogleCalendarSettings />
      </Suspense>
    </SettingsPageShell>
  )
}
