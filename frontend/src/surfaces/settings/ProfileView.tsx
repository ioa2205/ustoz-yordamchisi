'use client'

import { useTranslations } from 'next-intl'
import type { ProfileResponse } from '@app/zod-schemas/users'
import { Problem } from '@/components/desk'
import { useMe } from '@/features/users/hooks/useMe'
import { useProfile, useUpdateProfile } from '@/features/users/hooks/useProfile'
import { ProfileContent } from './ProfileContent'
import { SettingsSkeleton } from './SettingsSkeleton'

export function ProfileView({ initialName }: { initialName: string }) {
  const t = useTranslations('app')
  const profile = useProfile()
  const email = useMe().data?.user.email
  const update = useUpdateProfile()

  if (profile.isPending) return <SettingsSkeleton />
  if (profile.isError && !profile.data) {
    return (
      <Problem
        title={t('settings.loadError')}
        retryLabel={t('states.retry')}
        onRetry={() => void profile.refetch()}
      />
    )
  }

  // The endpoint returns the flat user profile defined in the shared Zod schema.
  const data = profile.data as unknown as ProfileResponse
  return (
    <ProfileContent
      profile={data}
      initialName={initialName}
      email={email}
      saving={update.isPending}
      failed={update.isError}
      onSave={async (patch) =>
        update.mutateAsync(patch).then(
          (result) => result as unknown as ProfileResponse,
          () => null,
        )
      }
    />
  )
}
