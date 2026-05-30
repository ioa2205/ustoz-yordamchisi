import Link from 'next/link'
import { CalendarDays, School } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { Badge, Button } from '@app/ui'
import { SettingsCard, SettingsPageShell } from '@/components/settings/SettingsCard'

export default async function IntegrationsSettingsPage() {
  const t = await getTranslations('settings')
  return (
    <SettingsPageShell title={t('integrationsTitle')} description={t('integrationsDescription')}>
      <SettingsCard title={t('integrationsTitle')}>
        <div className="grid gap-3">
          <div className="flex items-center gap-3 rounded-lg border p-4">
            <div className="flex size-10 items-center justify-center rounded-md bg-muted">
              <CalendarDays className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium">Google Calendar</p>
              <p className="text-sm text-muted-foreground">{t('googleCalendar.description')}</p>
            </div>
            <Button asChild type="button" variant="outline">
              <Link href="/settings/integrations/google-calendar">{t('manage')}</Link>
            </Button>
          </div>
          <IntegrationRow icon={<School className="size-5" />} name="Emaktab" action={t('connect')} />
        </div>
      </SettingsCard>
    </SettingsPageShell>
  )
}

function IntegrationRow({ icon, name, action }: { icon: React.ReactNode; name: string; action: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border p-4">
      <div className="flex size-10 items-center justify-center rounded-md bg-muted">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{name}</p>
        <Badge variant="secondary">Phase 15+</Badge>
      </div>
      <Button type="button" variant="outline" disabled>{action}</Button>
    </div>
  )
}
