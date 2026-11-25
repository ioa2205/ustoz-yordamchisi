'use client'

import { useId } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Field, Segmented, Select, Switch } from '@/components/desk'
import type { AppLocale } from '@/i18n-config'
import type { ThemeMode } from '@/stores/ui-store'
import { DURATIONS } from '@/surfaces/create/create-request'
import { SettingsCard } from './SettingsCard'

const THEME_OPTIONS = [
  { value: 'light', Icon: Sun },
  { value: 'dark', Icon: Moon },
  { value: 'system', Icon: Monitor },
] as const

const LANGUAGES = [
  { value: 'uz', name: 'O‘zbekcha' },
  { value: 'ru', name: 'Русский' },
  { value: 'en', name: 'English' },
] as const

export function PreferencesContent({
  locale,
  theme,
  showSunday,
  defaultLessonMinutes,
  onLocaleChange,
  onThemeChange,
  onShowSundayChange,
  onDefaultLessonMinutesChange,
}: {
  locale: AppLocale
  theme: ThemeMode
  showSunday: boolean
  defaultLessonMinutes: number
  onLocaleChange: (locale: AppLocale) => void
  onThemeChange: (theme: ThemeMode) => void
  onShowSundayChange: (show: boolean) => void
  onDefaultLessonMinutesChange: (minutes: number) => void
}) {
  const t = useTranslations('app.settings.preferences')
  const common = useTranslations('common')
  const create = useTranslations('app.create.fields')
  const sundayId = useId()
  const knownDurations: readonly number[] = DURATIONS
  const durations = knownDurations.includes(defaultLessonMinutes)
    ? knownDurations
    : [...knownDurations, defaultLessonMinutes]

  return (
    <>
      <SettingsCard title={t('accountTitle')}>
        <div className="yd-settings-control">
          <div>
            <p className="yd-settings-label">{t('languageTitle')}</p>
            <p className="yd-hint">{t('languageSub')}</p>
          </div>
          <Segmented<AppLocale>
            label={t('languageTitle')}
            value={locale}
            onChange={onLocaleChange}
            className="yd-settings-segmented"
            fill
            options={LANGUAGES.map(({ value, name }) => ({
              value,
              label: <span lang={value}>{name}</span>,
            }))}
          />
        </div>
        <div className="yd-settings-control">
          <div>
            <p className="yd-settings-label">{t('themeTitle')}</p>
            <p className="yd-hint">{t('themeSub')}</p>
          </div>
          <Segmented<ThemeMode>
            label={t('themeTitle')}
            value={theme}
            onChange={onThemeChange}
            className="yd-settings-segmented"
            fill
            options={THEME_OPTIONS.map(({ value, Icon }) => ({
              value,
              label: common(value),
              icon: <Icon size={16} strokeWidth={1.75} aria-hidden="true" />,
            }))}
          />
        </div>
      </SettingsCard>

      <SettingsCard title={t('deviceTitle')}>
        <div className="yd-settings-row">
          <div>
            <label className="yd-settings-label" htmlFor={sundayId}>{t('showSunday')}</label>
            <p className="yd-hint" id={sundayId + '-hint'}>{t('showSundayHint')}</p>
          </div>
          <span className="yd-settings-switch">
            <Switch
              id={sundayId}
              aria-describedby={sundayId + '-hint'}
              checked={showSunday}
              onCheckedChange={onShowSundayChange}
            />
          </span>
        </div>
        <Field label={t('lessonMinutes')} hint={t('lessonMinutesHint')} className="yd-settings-duration">
          <Select
            value={defaultLessonMinutes}
            onChange={(event) => onDefaultLessonMinutesChange(Number(event.target.value))}
          >
            {durations.map((minutes) => (
              <option key={minutes} value={minutes}>
                {create('durationValue', { count: minutes })}
              </option>
            ))}
          </Select>
        </Field>
      </SettingsCard>
    </>
  )
}
