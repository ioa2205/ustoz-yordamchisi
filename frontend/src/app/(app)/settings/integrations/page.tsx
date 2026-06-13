import { getTranslations } from 'next-intl/server'
import { SettingsPageShell } from '@/components/settings/SettingsCard'
import { IntegrationsSettings } from '@/components/settings/IntegrationsSettings'

export default async function IntegrationsSettingsPage() {
  const t = await getTranslations('settings')
  return (
    <SettingsPageShell title={t('integrationsTitle')} description={t('integrationsDescription')}>
      <IntegrationsSettings />
    </SettingsPageShell>
  )
}
