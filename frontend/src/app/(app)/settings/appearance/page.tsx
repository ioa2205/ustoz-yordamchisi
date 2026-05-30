'use client'

import { useTranslations } from 'next-intl'
import { Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Button, cn } from '@app/ui'
import { SettingsCard, SettingsPageShell } from '@/components/settings/SettingsCard'
import { LocaleSwitcher } from '@/components/app-shell/LocaleSwitcher'
import { accents, accentHex, useUiStore, type Accent, type ThemeMode } from '@/stores/ui-store'

export default function AppearanceSettingsPage() {
  const t = useTranslations('settings')
  const common = useTranslations('common')
  const theme = useUiStore((state) => state.theme)
  const accent = useUiStore((state) => state.accent)
  const setTheme = useUiStore((state) => state.setTheme)
  const setAccent = useUiStore((state) => state.setAccent)

  return (
    <SettingsPageShell title={t('appearanceTitle')} description={t('appearanceDescription')}>
      <SettingsCard title={common('theme')} description={t('appearanceDescription')}>
        <div className="grid gap-6 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>{common('language')}</Label>
            <LocaleSwitcher />
          </div>
          <div className="space-y-2">
            <Label>{common('theme')}</Label>
            <Select value={theme} onValueChange={(value) => setTheme(value as ThemeMode)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">{common('light')}</SelectItem>
                <SelectItem value="dark">{common('dark')}</SelectItem>
                <SelectItem value="system">{common('system')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{common('accent')}</Label>
            <div className="flex flex-wrap gap-2">
              {accents.map((item) => (
                <Button
                  key={item}
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`${common('accent')}: ${item}`}
                  className={cn(accent === item && 'ring-2 ring-ring ring-offset-2')}
                  onClick={() => setAccent(item)}
                >
                  <span className="size-5 rounded-full" style={{ backgroundColor: accentHex[item as Accent] }} />
                </Button>
              ))}
            </div>
          </div>
        </div>
      </SettingsCard>
    </SettingsPageShell>
  )
}
