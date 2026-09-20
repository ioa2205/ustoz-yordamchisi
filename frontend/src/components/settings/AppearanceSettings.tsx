'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Check, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { Segmented } from '@/components/ua'
import { SettingsCard } from '@/components/settings/SettingsCard'
import { localeCookieName, locales, type AppLocale } from '@/i18n-config'
import { api, call } from '@/lib/api/client'
import { setBrowserCookie } from '@/lib/browser-cookie'
import { useUiStore, type ThemeMode } from '@/stores/ui-store'

const THEMES: { value: ThemeMode; Icon: LucideIcon }[] = [
  { value: 'light', Icon: Sun },
  { value: 'dark', Icon: Moon },
  { value: 'system', Icon: Monitor },
]

/** Each language in its own words, so it can be found from any of them. */
const LANGUAGE_NAMES: Record<AppLocale, string> = {
  uz: 'O‘zbekcha',
  ru: 'Русский',
  en: 'English',
}
const LANGUAGE_ORDER: AppLocale[] = ['uz', 'ru', 'en']

/**
 * Theme and language. The theme applies at once (and is kept on the server
 * through the ui-store); a new language reloads the page's words.
 */
export function AppearanceSettings() {
  const t = useTranslations('settings.appearance')
  const common = useTranslations('common')
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const locale = useLocale() as AppLocale
  const router = useRouter()

  function changeLocale(next: AppLocale) {
    if (next === locale) return
    setBrowserCookie(localeCookieName, next)
    // Kept on the profile too, so emails and other devices follow; the
    // cookie already applies it here, so a failed save changes nothing.
    void call(api.PATCH('/users/me/profile', { body: { uiLocale: next.toUpperCase() } })).catch(() => undefined)
    router.refresh()
  }

  return (
    <>
      <SettingsCard title={t('themeTitle')} sub={t('themeSub')}>
        <div className="ua-choices" role="radiogroup" aria-label={t('themeTitle')}>
          {THEMES.map(({ value, Icon }) => (
            <label key={value} className="ua-choice">
              <input
                type="radio"
                name="theme"
                value={value}
                className="sr-only"
                checked={theme === value}
                onChange={() => setTheme(value)}
              />
              <Swatch mode={value} />
              <span className="ua-choice-name">
                <Icon size={17} aria-hidden="true" />
                {common(value)}
                <Check size={17} className="ua-choice-tick" aria-hidden="true" />
              </span>
            </label>
          ))}
        </div>
      </SettingsCard>

      <SettingsCard title={t('languageTitle')} sub={t('languageSub')} index={1}>
        <Segmented
          label={t('languageTitle')}
          value={locales.includes(locale) ? locale : 'uz'}
          onChange={changeLocale}
          fill
          options={LANGUAGE_ORDER.map((value) => ({
            value,
            label: <span lang={value}>{LANGUAGE_NAMES[value]}</span>,
          }))}
        />
      </SettingsCard>
    </>
  )
}

/** A small picture of the app in a theme; "system" shows both halves. */
function Swatch({ mode }: { mode: ThemeMode }) {
  const halves: Array<'light' | 'dark'> = mode === 'system' ? ['light', 'dark'] : [mode]
  return (
    <span className="ua-swatch" aria-hidden="true">
      {halves.map((half) => (
        <span key={half} data-mode={half}>
          <i>
            <b />
            <s />
          </i>
        </span>
      ))}
    </span>
  )
}
