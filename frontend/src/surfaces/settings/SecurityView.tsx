'use client'

import { signOut } from 'next-auth/react'
import { useTranslations } from 'next-intl'
import { useConfirm } from '@/components/desk'
import { useImpersonationContext } from '@/features/admin/impersonation/use-impersonation'
import { useChangePassword, useLogoutAll } from '@/features/users/hooks/useAccountSecurity'
import { useMe } from '@/features/users/hooks/useMe'
import { isApiError } from '@/lib/api/error'
import { SecurityContent, type PasswordError, type PasswordRestriction } from './SecurityContent'

function signInAgain() {
  void signOut({ callbackUrl: '/login' })
}

export function SecurityView() {
  const t = useTranslations('app.settings.security')
  const common = useTranslations('app.common')
  const confirm = useConfirm()
  const impersonating = useImpersonationContext() !== null
  const provider = useMe().data?.user.authProvider
  const change = useChangePassword()
  const logout = useLogoutAll()

  let restriction: PasswordRestriction | null = null
  if (impersonating) restriction = 'impersonating'
  else if (provider === 'GOOGLE') restriction = 'noPasswordGoogle'
  else if (provider === 'PHONE') restriction = 'noPasswordPhone'

  async function changePassword(currentPassword: string, newPassword: string): Promise<PasswordError | null> {
    try {
      await change.mutateAsync({ currentPassword, newPassword })
      return null
    } catch (error) {
      if (!isApiError(error)) return 'passwordError'
      switch (error.status) {
        case 401:
          return 'wrongCurrent'
        case 429:
          return 'tooMany'
        case 403:
          return 'impersonating'
        case 400:
        case 422:
          return restriction ?? 'rulesUnmet'
        default:
          return 'passwordError'
      }
    }
  }

  async function logoutEverywhere() {
    const ok = await confirm({
      title: t('logoutAllTitle'),
      body: t('logoutAllBody'),
      confirmLabel: t('logoutAllConfirm'),
      cancelLabel: common('cancel'),
      closeLabel: common('close'),
      tone: 'danger',
    })
    if (!ok) return
    await logout.mutateAsync().then(signInAgain, () => undefined)
  }

  return (
    <SecurityContent
      restriction={restriction}
      changing={change.isPending}
      loggingOut={logout.isPending}
      onChangePassword={changePassword}
      onSignInAgain={signInAgain}
      onLogoutEverywhere={() => void logoutEverywhere()}
    />
  )
}
