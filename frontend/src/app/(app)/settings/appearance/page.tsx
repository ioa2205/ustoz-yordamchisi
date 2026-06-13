import { getTranslations } from 'next-intl/server'
import { SettingsPageShell } from '@/components/settings/SettingsCard'
import { AppearanceSettings } from '@/components/settings/AppearanceSettings'

export default async function AppearanceSettingsPage() {
  const t = await getTranslations('settings')
  return (
    <SettingsPageShell title={t('appearanceTitle')} description={t('appearanceDescription')}>
      <AppearanceSettings />
    </SettingsPageShell>
  )
}
