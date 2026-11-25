'use client'

import { useTranslations } from 'next-intl'
import type { PreferencesResponse } from '@app/zod-schemas/users'
import { Problem } from '@/components/desk'
import { useMe } from '@/features/users/hooks/useMe'
import { usePreferences, useTogglePreference } from '@/features/users/hooks/usePreferences'
import { NotificationsContent } from './NotificationsContent'

export function NotificationsView() {
  const t = useTranslations('app')
  const prefs = usePreferences()
  const toggle = useTogglePreference()
  const email = useMe().data?.user.email

  if (prefs.isError && !prefs.data) {
    return (
      <Problem
        title={t('settings.notifications.errorTitle')}
        retryLabel={t('states.retry')}
        onRetry={() => void prefs.refetch()}
      />
    )
  }

  return (
    <NotificationsContent
      preferences={prefs.data as unknown as PreferencesResponse | undefined}
      email={email}
      saving={toggle.isPending}
      onToggle={(group, key, value) => toggle.mutate({ group, key, value })}
    />
  )
}
