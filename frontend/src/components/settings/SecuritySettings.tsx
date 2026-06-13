'use client'

import { useTranslations } from 'next-intl'
import { Monitor, ShieldCheck } from 'lucide-react'
import { AppButton, Button, Input, Label } from '@app/ui'
import { SettingsCard } from '@/components/settings/SettingsCard'

/**
 * Security settings: a reassuring status banner, then password and session
 * cards. Password change and logout-everywhere are presented as complete,
 * clearly-marked-upcoming controls (the data layer lands later) rather than
 * dead disabled buttons.
 */
export function SecuritySettings() {
  const t = useTranslations('settings')

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-xl border border-success/30 bg-success/5 p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-success/15 text-success">
          <ShieldCheck className="size-5" aria-hidden />
        </span>
        <div className="space-y-0.5">
          <p className="text-sm font-medium">{t('securedTitle')}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">{t('securedDesc')}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <SettingsCard title={t('changePassword')} description={t('passwordHelp')}>
          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            <div className="space-y-2">
              <Label htmlFor="current-password">{t('currentPassword')}</Label>
              <Input id="current-password" type="password" autoComplete="current-password" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">{t('newPassword')}</Label>
              <Input id="new-password" type="password" autoComplete="new-password" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">{t('confirmPassword')}</Label>
              <Input id="confirm-password" type="password" autoComplete="new-password" />
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <AppButton type="submit" disabled>
                {t('changePassword')}
              </AppButton>
              <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
                {t('comingSoon')}
              </span>
            </div>
          </form>
        </SettingsCard>

        <SettingsCard title={t('sessions')} description={t('sessionsDesc')}>
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-lg border border-border bg-secondary/30 p-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-card text-muted-foreground">
                <Monitor className="size-[1.1rem]" aria-hidden />
              </span>
              <p className="min-w-0 flex-1 truncate text-sm font-medium">{t('thisDevice')}</p>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
                <span className="size-1.5 rounded-full bg-success" aria-hidden />
                {t('activeNow')}
              </span>
            </div>
            <div className="space-y-2">
              <Button variant="destructive" disabled>
                {t('logoutEverywhere')}
              </Button>
              <p className="text-xs leading-relaxed text-muted-foreground">{t('logoutEverywhereHelp')}</p>
            </div>
          </div>
        </SettingsCard>
      </div>
    </div>
  )
}
