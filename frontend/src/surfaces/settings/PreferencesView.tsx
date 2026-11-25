'use client'

import { useLocale } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useUpdateProfile } from '@/features/users/hooks/useProfile'
import { localeCookieName, normalizeLocale, type AppLocale } from '@/i18n-config'
import { setBrowserCookie } from '@/lib/browser-cookie'
import { useUiStore } from '@/stores/ui-store'
import { PreferencesContent } from './PreferencesContent'

export function PreferencesView() {
  const locale = normalizeLocale(useLocale()) ?? 'uz'
  const router = useRouter()
  const updateProfile = useUpdateProfile({ silentError: true })
  const theme = useUiStore((state) => state.theme)
  const setTheme = useUiStore((state) => state.setTheme)
  const showSunday = useUiStore((state) => state.showSunday)
  const setShowSunday = useUiStore((state) => state.setShowSunday)
  const defaultLessonMinutes = useUiStore((state) => state.defaultLessonMinutes)
  const setDefaultLessonMinutes = useUiStore((state) => state.setDefaultLessonMinutes)

  function changeLocale(next: AppLocale) {
    if (next === locale) return
    setBrowserCookie(localeCookieName, next)
    updateProfile.mutate({ uiLocale: next.toUpperCase() })
    router.refresh()
  }

  return (
    <PreferencesContent
      locale={locale}
      theme={theme}
      showSunday={showSunday}
      defaultLessonMinutes={defaultLessonMinutes}
      onLocaleChange={changeLocale}
      onThemeChange={setTheme}
      onShowSundayChange={setShowSunday}
      onDefaultLessonMinutesChange={setDefaultLessonMinutes}
    />
  )
}
