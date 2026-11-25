'use client'

import { useId } from 'react'
import { useTranslations } from 'next-intl'
import type { PreferencesResponse } from '@app/zod-schemas/users'
import { LoadingRows, Switch } from '@/components/desk'
import type { PreferenceGroup } from '@/features/users/hooks/usePreferences'
import { SettingsCard } from './SettingsCard'

const GROUPS = [
  { group: 'emailNotifications', keys: ['securityAlerts', 'weeklyDigest', 'classroomActivity', 'productUpdates'] },
  { group: 'pushNotifications', keys: ['reminders', 'classroomActivity'] },
] as const

export function NotificationsContent({
  preferences,
  email,
  saving,
  onToggle,
}: {
  preferences: PreferencesResponse | undefined
  email?: string | undefined
  saving: boolean
  onToggle: (group: PreferenceGroup, key: string, value: boolean) => void
}) {
  const t = useTranslations('app.settings.notifications')
  const loading = useTranslations('app.states')('loading')
  const idPrefix = useId()

  return (
    <>
      {GROUPS.map(({ group, keys }) => {
        const isEmail = group === 'emailNotifications'
        const title = t(isEmail ? 'emailTitle' : 'smsTitle')
        const emailDescription = email ? t('emailSub', { email }) : t('emailSubNoAddress')
        const values = preferences?.[group]

        return (
          <SettingsCard key={group} title={title} sub={isEmail ? emailDescription : t('smsSub')}>
            {values ? (
              <ul className="yd-settings-list">
                {keys.map((key) => {
                  const id = [idPrefix, group, key].join('-')
                  return (
                    <li key={key} className="yd-settings-row">
                      <div>
                        <label className="yd-settings-label" htmlFor={id}>{t(key)}</label>
                        <p className="yd-hint" id={id + '-hint'}>{t(`${key}Desc`)}</p>
                      </div>
                      <span className="yd-settings-switch">
                        <Switch
                          id={id}
                          aria-describedby={id + '-hint'}
                          aria-disabled={saving}
                          checked={values[key] !== false}
                          onCheckedChange={(value) => {
                            if (!saving) onToggle(group, key, value)
                          }}
                        />
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <LoadingRows rows={keys.length} label={loading} />
            )}
          </SettingsCard>
        )
      })}
    </>
  )
}
