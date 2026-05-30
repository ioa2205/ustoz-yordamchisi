import { getTranslations } from 'next-intl/server'
import { Label, Switch } from '@app/ui'
import { SettingsCard, SettingsPageShell } from '@/components/settings/SettingsCard'

export default async function NotificationsSettingsPage() {
  const t = await getTranslations('settings')
  const items = ['securityAlerts', 'weeklyDigest', 'classroomActivity', 'reminders', 'mentions'] as const
  return (
    <SettingsPageShell title={t('notificationsTitle')} description={t('notificationsDescription')}>
      <SettingsCard title={t('emailNotifications')}>
        <div className="grid gap-4">
          {items.map((item) => (
            <div key={item} className="flex items-center justify-between rounded-lg border p-4">
              <Label>{t(item)}</Label>
              <Switch defaultChecked={item === 'securityAlerts'} aria-label={t(item)} />
            </div>
          ))}
        </div>
      </SettingsCard>
    </SettingsPageShell>
  )
}
