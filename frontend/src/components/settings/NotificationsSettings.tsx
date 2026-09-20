'use client'

import { useTranslations } from 'next-intl'
import type { PreferencesResponse } from '@app/zod-schemas/users'
import { LoadingRows, Pill, Problem, UaSwitch } from '@/components/ua'
import { SettingsCard } from '@/components/settings/SettingsCard'
import { useMe } from '@/features/users/hooks/useMe'
import { usePreferences, useTogglePreference, type PreferenceGroup } from '@/features/users/hooks/usePreferences'

const GROUPS: Array<{ group: PreferenceGroup; items: Array<{ key: string; recommended?: boolean }> }> = [
  {
    group: 'emailNotifications',
    items: [
      { key: 'securityAlerts', recommended: true },
      { key: 'weeklyDigest' },
      { key: 'classroomActivity' },
      { key: 'productUpdates' },
    ],
  },
  {
    group: 'pushNotifications',
    items: [{ key: 'reminders' }, { key: 'classroomActivity' }],
  },
]

/**
 * What reaches the teacher outside the app, by email and by SMS. Every switch
 * saves as it flips; a topic nobody has turned off is on (the server's rule).
 */
export function NotificationsSettings() {
  const t = useTranslations('settings.notifications')
  const common = useTranslations('common')
  const prefs = usePreferences()
  const toggle = useTogglePreference()
  const email = useMe().data?.user.email

  if (prefs.isError) {
    return (
      <section className="ua-card ua-in">
        <Problem title={t('errorTitle')} retryLabel={common('retry')} onRetry={() => void prefs.refetch()} />
      </section>
    )
  }

  return (
    <>
      {GROUPS.map(({ group, items }, index) => {
        const isEmail = group === 'emailNotifications'
        // The OpenAPI stub types preferences loosely; the zod shape is the real one.
        const data = prefs.data as unknown as PreferencesResponse | undefined
        const values = (data?.[group] ?? {}) as Record<string, unknown>
        return (
          <SettingsCard
            key={group}
            index={index}
            title={t(isEmail ? 'emailTitle' : 'smsTitle')}
            sub={isEmail ? (email ? t('emailSub', { email }) : t('emailSubNoAddress')) : t('smsSub')}
          >
            {prefs.isPending ? (
              <LoadingRows rows={items.length} label={common('loading')} />
            ) : (
              <ul className="ua-set-list">
                {items.map(({ key, recommended }) => {
                  const id = `notif-${group}-${key}`
                  return (
                    <li key={key} className="ua-set-row">
                      <div className="ua-set-text">
                        <label htmlFor={id}>
                          {t(key)}
                          {recommended ? <Pill tone="accent">{t('recommended')}</Pill> : null}
                        </label>
                        <p id={`${id}-desc`}>{t(`${key}Desc`)}</p>
                      </div>
                      <UaSwitch
                        id={id}
                        aria-describedby={`${id}-desc`}
                        checked={values[key] !== false}
                        onCheckedChange={(value) => toggle.mutate({ group, key, value })}
                      />
                    </li>
                  )
                })}
              </ul>
            )}
          </SettingsCard>
        )
      })}
    </>
  )
}
