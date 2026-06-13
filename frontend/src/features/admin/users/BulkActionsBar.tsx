'use client'

import { useState } from 'react'
import { Ban, CircleCheck, LogOut, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, toast } from '@app/ui'
import { Can } from '../auth/Can'
import { ReasonRequiredAction } from '../components/ReasonRequiredAction'
import { useUserLifecycle } from '../hooks'

type BulkKind = 'suspend' | 'unsuspend' | 'forceLogout'

export function BulkActionsBar({
  selectedIds,
  onClear,
}: {
  selectedIds: string[]
  onClear: () => void
}) {
  const t = useTranslations('admin')
  const lifecycle = useUserLifecycle()
  const [active, setActive] = useState<BulkKind | null>(null)

  if (selectedIds.length === 0) return null

  const count = selectedIds.length
  const mutationFor = (kind: BulkKind) =>
    kind === 'suspend'
      ? lifecycle.suspend
      : kind === 'unsuspend'
        ? lifecycle.unsuspend
        : lifecycle.forceLogout

  const labels: Record<BulkKind, { title: string; confirm: string; destructive: boolean }> = {
    suspend: { title: t('users.bulkSuspendTitle'), confirm: t('actions.suspend'), destructive: true },
    unsuspend: { title: t('users.bulkUnsuspendTitle'), confirm: t('actions.unsuspend'), destructive: false },
    forceLogout: { title: t('users.bulkForceLogoutTitle'), confirm: t('actions.forceLogout'), destructive: true },
  }
  const current = active ? labels[active] : null

  async function run(reason: string) {
    if (!active) return
    const mutation = mutationFor(active)
    const results = await Promise.allSettled(
      selectedIds.map((id) => mutation.mutateAsync({ id, reason })),
    )
    const ok = results.filter((r) => r.status === 'fulfilled').length
    toast.success(t('users.bulkDone', { ok, total: count }))
    onClear()
  }

  return (
    <>
      <div className="glass sticky bottom-20 z-20 mx-auto flex w-fit max-w-[calc(100vw-2rem)] flex-wrap items-center justify-center gap-1.5 rounded-full px-4 py-2 lg:bottom-4">
        <span className="text-sm font-medium">{t('users.selectedCount', { count })}</span>
        {count > 50 && (
          <span className="text-xs text-warning">{t('users.bulkAsync')}</span>
        )}
        <Can permission="users:suspend">
          <Button variant="ghost" size="sm" onClick={() => setActive('suspend')}>
            <Ban className="mr-1 size-4" />
            {t('actions.suspend')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setActive('unsuspend')}>
            <CircleCheck className="mr-1 size-4" />
            {t('actions.unsuspend')}
          </Button>
        </Can>
        <Can permission="users:force_logout">
          <Button variant="ghost" size="sm" onClick={() => setActive('forceLogout')}>
            <LogOut className="mr-1 size-4" />
            {t('actions.forceLogout')}
          </Button>
        </Can>
        <Button variant="ghost" size="icon" aria-label={t('users.clearSelection')} onClick={onClear}>
          <X className="size-4" />
        </Button>
      </div>

      {current && (
        <ReasonRequiredAction
          open={active !== null}
          onOpenChange={(o) => !o && setActive(null)}
          title={current.title}
          description={t('users.bulkTarget', { count })}
          confirmLabel={current.confirm}
          variant={current.destructive ? 'destructive' : 'default'}
          onConfirm={run}
        />
      )}
    </>
  )
}
