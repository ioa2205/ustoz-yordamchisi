import { getTranslations } from 'next-intl/server'
import { auth } from '@/lib/auth'
import { SettingsPageShell } from '@/components/settings/SettingsCard'
import { ProfileSettingsForm } from '@/components/settings/ProfileSettingsForm'

export default async function ProfileSettingsPage() {
  const t = await getTranslations('settings')
  const session = await auth()
  const name = session?.user.fullName ?? session?.user.name ?? ''

  return (
    <SettingsPageShell title={t('profileTitle')} description={t('profileDescription')}>
      <ProfileSettingsForm initialName={name} />
    </SettingsPageShell>
  )
}
