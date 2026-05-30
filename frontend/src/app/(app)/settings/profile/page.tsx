import { getTranslations } from 'next-intl/server'
import { AppButton, Avatar, AvatarFallback, Button, Input, Label, Textarea } from '@app/ui'
import { auth } from '@/lib/auth'
import { SettingsCard, SettingsPageShell } from '@/components/settings/SettingsCard'

export default async function ProfileSettingsPage() {
  const t = await getTranslations('settings')
  const session = await auth()
  const name = session?.user.fullName ?? session?.user.name ?? ''

  return (
    <SettingsPageShell title={t('profileTitle')} description={t('profileDescription')}>
      <SettingsCard title={t('profileTitle')}>
        <form className="grid gap-6 lg:grid-cols-[220px_1fr]">
          <div className="space-y-3">
            <Avatar className="size-24">
              <AvatarFallback>{name.slice(0, 2).toUpperCase() || 'UY'}</AvatarFallback>
            </Avatar>
            <Button type="button" variant="outline" disabled>
              {t('uploadAvatar')}
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('profileTitle')}>
              <Input defaultValue={name} autoComplete="name" />
            </Field>
            <Field label={t('school')}>
              <Input placeholder="School name" />
            </Field>
            <Field label={t('subject')}>
              <Input placeholder="Mathematics" />
            </Field>
            <Field label={t('experienceYears')}>
              <Input type="number" min={0} max={80} />
            </Field>
            <Field label={t('bio')} className="sm:col-span-2">
              <Textarea placeholder="A short teaching bio" />
            </Field>
            <div className="sm:col-span-2">
              <AppButton disabled>{t('profileTitle')}</AppButton>
            </div>
          </div>
        </form>
      </SettingsCard>
    </SettingsPageShell>
  )
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className ? `space-y-2 ${className}` : 'space-y-2'}>
      <Label>{label}</Label>
      {children}
    </div>
  )
}
