import { getTranslations } from 'next-intl/server'
import { SettingsPageShell } from '@/components/settings/SettingsCard'
import { NotificationsSettings } from '@/components/settings/NotificationsSettings'

export default async function NotificationsSettingsPage() {
  const t = await getTranslations('settings')
  return (
    <SettingsPageShell title={t('notificationsTitle')} description={t('notificationsDescription')}>
      <NotificationsSettings />
    </SettingsPageShell>
  )
}
