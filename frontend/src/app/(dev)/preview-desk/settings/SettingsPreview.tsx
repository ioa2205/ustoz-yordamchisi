'use client'

import { useState } from 'react'
import { useLocale } from 'next-intl'
import { normalizeLocale, type AppLocale } from '@/i18n-config'
import type { SettingsSection } from '@/lib/routes'
import type { ThemeMode } from '@/stores/ui-store'
import { IntegrationsContent } from '@/surfaces/settings/IntegrationsContent'
import { NotificationsContent } from '@/surfaces/settings/NotificationsContent'
import { PreferencesContent } from '@/surfaces/settings/PreferencesContent'
import { ProfileContent } from '@/surfaces/settings/ProfileContent'
import { SecurityContent } from '@/surfaces/settings/SecurityContent'
import { SETTINGS_EMAIL, SETTINGS_PREFERENCES, SETTINGS_PROFILE } from '@/surfaces/settings/fixtures'

function PreviewPreferences() {
  const [locale, setLocale] = useState<AppLocale>(normalizeLocale(useLocale()) ?? 'uz')
  const [theme, setTheme] = useState<ThemeMode>('system')
  const [sunday, setSunday] = useState(false)
  const [minutes, setMinutes] = useState(45)

  return (
    <PreferencesContent
      locale={locale}
      theme={theme}
      showSunday={sunday}
      defaultLessonMinutes={minutes}
      onLocaleChange={setLocale}
      onThemeChange={setTheme}
      onShowSundayChange={setSunday}
      onDefaultLessonMinutesChange={setMinutes}
    />
  )
}

function PreviewNotifications() {
  const [preferences, setPreferences] = useState(SETTINGS_PREFERENCES)
  return (
    <NotificationsContent
      preferences={preferences}
      email={SETTINGS_EMAIL}
      saving={false}
      onToggle={(group, key, value) =>
        setPreferences((current) => ({ ...current, [group]: { ...current[group], [key]: value } }))
      }
    />
  )
}

export function SettingsPreview({ section }: { section: SettingsSection }) {
  switch (section) {
    case 'profile':
      return (
        <ProfileContent
          profile={SETTINGS_PROFILE}
          initialName={SETTINGS_PROFILE.fullName}
          email={SETTINGS_EMAIL}
          failed={false}
          saving={false}
          onSave={async (patch) => ({ ...SETTINGS_PROFILE, ...patch })}
        />
      )
    case 'preferences':
      return <PreviewPreferences />
    case 'notifications':
      return <PreviewNotifications />
    case 'security':
      return (
        <SecurityContent
          restriction={null}
          changing={false}
          loggingOut={false}
          onChangePassword={async () => null}
          onSignInAgain={() => {}}
          onLogoutEverywhere={() => {}}
        />
      )
    case 'integrations':
      return <IntegrationsContent connection="connected" />
  }
}
