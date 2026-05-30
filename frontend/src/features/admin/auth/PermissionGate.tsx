'use client'

import { useEffect, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from '@app/ui'
import { useAdminPermissions } from './use-admin-permissions'
import type { PermissionKey } from '../api/types'
import { AdminPageSkeleton } from '../components/AdminPageSkeleton'

interface PermissionGateProps {
  /** A single permission, or several that are ALL required to view the page. */
  permission: PermissionKey | PermissionKey[]
  children: ReactNode
}

/**
 * Page-level guard. While permissions load it shows a skeleton; if the admin
 * lacks the requirement it toasts and bounces to the overview. Backend routes
 * enforce the same permission, so this is UX, not the security boundary.
 */
export function PermissionGate({ permission, children }: PermissionGateProps) {
  const router = useRouter()
  const t = useTranslations('admin')
  const { can, isLoading } = useAdminPermissions()
  const perms = Array.isArray(permission) ? permission : [permission]
  const allowed = perms.every((p) => can(p))

  useEffect(() => {
    if (!isLoading && !allowed) {
      toast.error(t('permissions.denied'))
      router.replace('/admin/overview')
    }
  }, [isLoading, allowed, router, t])

  if (isLoading) return <AdminPageSkeleton />
  if (!allowed) return null
  return <>{children}</>
}
