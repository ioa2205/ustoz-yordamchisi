'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  Ban,
  CircleCheck,
  KeyRound,
  LogOut,
  MoreHorizontal,
  Trash2,
  UserCog,
  UserSearch,
} from 'lucide-react'
import {
  Button,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  toast,
} from '@app/ui'
import { Can } from '../auth/Can'
import { ReasonRequiredAction } from '../components/ReasonRequiredAction'
import { StartImpersonationDialog } from '../impersonation/StartImpersonationDialog'
import { useUserLifecycle } from '../hooks'
import type { UserStatus } from '../api/types'

type ActionKind = 'suspend' | 'unsuspend' | 'forceLogout' | 'resetPassword' | 'delete'

interface TargetUser {
  id: string
  fullName: string
  email: string
  status: UserStatus
}

export function UserActions({
  user,
  variant = 'menu',
  onOpenDetail,
  children,
}: {
  user: TargetUser
  variant?: 'menu' | 'panel' | 'context'
  onOpenDetail?: () => void
  /** Only used by the `context` variant: the element that right-click targets. */
  children?: React.ReactNode
}) {
  const t = useTranslations('admin')
  const lifecycle = useUserLifecycle()
  const [active, setActive] = useState<ActionKind | null>(null)
  const [impersonateOpen, setImpersonateOpen] = useState(false)

  const target = `${user.fullName} (${user.email})`

  const config: Record<
    ActionKind,
    { title: string; confirm: string; destructive: boolean; run: (reason: string) => Promise<unknown> }
  > = {
    suspend: {
      title: t('actions.suspendTitle'),
      confirm: t('actions.suspend'),
      destructive: true,
      run: (reason) => lifecycle.suspend.mutateAsync({ id: user.id, reason }),
    },
    unsuspend: {
      title: t('actions.unsuspendTitle'),
      confirm: t('actions.unsuspend'),
      destructive: false,
      run: (reason) => lifecycle.unsuspend.mutateAsync({ id: user.id, reason }),
    },
    forceLogout: {
      title: t('actions.forceLogoutTitle'),
      confirm: t('actions.forceLogout'),
      destructive: true,
      run: (reason) => lifecycle.forceLogout.mutateAsync({ id: user.id, reason }),
    },
    resetPassword: {
      title: t('actions.resetPasswordTitle'),
      confirm: t('actions.resetPassword'),
      destructive: false,
      run: (reason) => lifecycle.resetPassword.mutateAsync({ id: user.id, reason }),
    },
    delete: {
      title: t('actions.deleteTitle'),
      confirm: t('actions.delete'),
      destructive: true,
      run: (reason) => lifecycle.scheduleDelete.mutateAsync({ id: user.id, reason }),
    },
  }

  const current = active ? config[active] : null

  const items = (
    <>
      {onOpenDetail && (
        <ActionEntry variant={variant} onClick={onOpenDetail} icon={UserSearch}>
          {t('actions.openDetail')}
        </ActionEntry>
      )}
      <Can permission="users:impersonate">
        <ActionEntry variant={variant} onClick={() => setImpersonateOpen(true)} icon={UserCog}>
          {t('actions.impersonate')}
        </ActionEntry>
      </Can>
      <Can permission="users:suspend">
        {user.status === 'SUSPENDED' ? (
          <ActionEntry variant={variant} onClick={() => setActive('unsuspend')} icon={CircleCheck}>
            {t('actions.unsuspend')}
          </ActionEntry>
        ) : (
          <ActionEntry variant={variant} onClick={() => setActive('suspend')} icon={Ban} danger>
            {t('actions.suspend')}
          </ActionEntry>
        )}
      </Can>
      <Can permission="users:force_logout">
        <ActionEntry variant={variant} onClick={() => setActive('forceLogout')} icon={LogOut}>
          {t('actions.forceLogout')}
        </ActionEntry>
      </Can>
      <Can permission="users:reset_password">
        <ActionEntry variant={variant} onClick={() => setActive('resetPassword')} icon={KeyRound}>
          {t('actions.resetPassword')}
        </ActionEntry>
      </Can>
      <Can permission="users:delete">
        <ActionEntry variant={variant} onClick={() => setActive('delete')} icon={Trash2} danger>
          {t('actions.delete')}
        </ActionEntry>
      </Can>
    </>
  )

  return (
    <>
      {variant === 'menu' ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t('actions.menuLabel')}>
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {items}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : variant === 'context' ? (
        <ContextMenu>
          <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
          <ContextMenuContent className="w-52">{items}</ContextMenuContent>
        </ContextMenu>
      ) : (
        <div className="flex flex-col gap-2">{items}</div>
      )}

      {current && (
        <ReasonRequiredAction
          open={active !== null}
          onOpenChange={(o) => !o && setActive(null)}
          title={current.title}
          target={target}
          confirmLabel={current.confirm}
          variant={current.destructive ? 'destructive' : 'default'}
          onConfirm={async (reason) => {
            await current.run(reason)
            toast.success(t('actions.done'))
          }}
        />
      )}

      <StartImpersonationDialog
        open={impersonateOpen}
        onOpenChange={setImpersonateOpen}
        target={user}
      />
    </>
  )
}

/** One action, rendered as a dropdown item (menu) or a button (panel). */
function ActionEntry({
  variant,
  onClick,
  icon: Icon,
  danger,
  children,
}: {
  variant: 'menu' | 'panel' | 'context'
  onClick: () => void
  icon: typeof Ban
  danger?: boolean
  children: React.ReactNode
}) {
  if (variant === 'menu') {
    return (
      <DropdownMenuItem onSelect={onClick} className={danger ? 'text-destructive focus:text-destructive' : undefined}>
        <Icon className="mr-2 size-4" />
        {children}
      </DropdownMenuItem>
    )
  }
  if (variant === 'context') {
    return (
      <ContextMenuItem onSelect={onClick} className={danger ? 'text-destructive focus:text-destructive' : undefined}>
        <Icon className="mr-2 size-4" />
        {children}
      </ContextMenuItem>
    )
  }
  return (
    <Button variant={danger ? 'destructive' : 'outline'} className="justify-start" onClick={onClick}>
      <Icon className="mr-2 size-4" />
      {children}
    </Button>
  )
}
