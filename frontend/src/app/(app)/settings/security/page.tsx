import { getTranslations } from 'next-intl/server'
import { AppButton, Button, Input, Label, Separator } from '@app/ui'
import { SettingsCard, SettingsPageShell } from '@/components/settings/SettingsCard'

export default async function SecuritySettingsPage() {
  const t = await getTranslations('settings')
  return (
    <SettingsPageShell title={t('securityTitle')} description={t('securityDescription')}>
      <div className="grid gap-4 lg:grid-cols-2">
        <SettingsCard title={t('changePassword')}>
          <form className="space-y-4">
            <div className="space-y-2">
              <Label>{t('currentPassword')}</Label>
              <Input type="password" autoComplete="current-password" />
            </div>
            <div className="space-y-2">
              <Label>{t('changePassword')}</Label>
              <Input type="password" autoComplete="new-password" />
            </div>
            <AppButton disabled>{t('changePassword')}</AppButton>
          </form>
        </SettingsCard>
        <SettingsCard title={t('sessions')}>
          <div className="space-y-4">
            <div className="rounded-lg border p-4">
              <p className="font-medium">Current browser</p>
              <p className="text-sm text-muted-foreground">Session details arrive with the data layer.</p>
            </div>
            <Separator />
            <Button variant="destructive" disabled>{t('logoutEverywhere')}</Button>
          </div>
        </SettingsCard>
      </div>
    </SettingsPageShell>
  )
}
