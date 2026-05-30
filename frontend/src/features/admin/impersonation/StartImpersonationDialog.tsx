'use client'

import { useTranslations } from 'next-intl'
import { ReasonRequiredAction } from '../components/ReasonRequiredAction'
import { useImpersonation } from './use-impersonation'

interface StartImpersonationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: { id: string; email: string; fullName: string }
}

/**
 * Confirmation for starting impersonation: shows the target, requires a ≥10-char
 * reason and the "audit-logged" acknowledgement (delegated to
 * ReasonRequiredAction), then starts the session and drops into the public app.
 */
export function StartImpersonationDialog({
  open,
  onOpenChange,
  target,
}: StartImpersonationDialogProps) {
  const t = useTranslations('admin')
  const { start } = useImpersonation()

  return (
    <ReasonRequiredAction
      open={open}
      onOpenChange={onOpenChange}
      title={t('impersonation.startTitle')}
      description={t('impersonation.startDescription')}
      target={`${target.fullName} (${target.email})`}
      confirmLabel={t('impersonation.startConfirm')}
      variant="destructive"
      onConfirm={async (reason) => {
        await start.mutateAsync({ targetUserId: target.id, reason })
      }}
    />
  )
}
