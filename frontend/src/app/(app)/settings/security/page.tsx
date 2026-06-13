import { getTranslations } from 'next-intl/server'
import { SettingsPageShell } from '@/components/settings/SettingsCard'
import { SecuritySettings } from '@/components/settings/SecuritySettings'

export default async function SecuritySettingsPage() {
  const t = await getTranslations('settings')
  return (
    <SettingsPageShell title={t('securityTitle')} description={t('securityDescription')}>
      <SecuritySettings />
    </SettingsPageShell>
  )
}
