'use client'

import type { ReactNode } from 'react'
import { useAdminPermissions } from './use-admin-permissions'
import type { PermissionKey } from '../api/types'

interface CanProps {
  /** A single permission, or several that are ALL required. */
  permission: PermissionKey | PermissionKey[]
  children: ReactNode
  /** Rendered when the permission is missing. Defaults to nothing (hide). */
  fallback?: ReactNode
}

/**
 * Declarative permission gate for individual UI elements. Renders `children`
 * only when the current admin holds every listed permission; otherwise renders
 * `fallback` (nothing by default). We hide rather than disable-with-tooltip so
 * the UI never leaks which privileges exist (architecture §14.8).
 */
export function Can({ permission, children, fallback = null }: CanProps): ReactNode {
  const { can, isLoading } = useAdminPermissions()
  // While whoami is loading we hide — never flash a privileged control.
  if (isLoading) return fallback
  const perms = Array.isArray(permission) ? permission : [permission]
  return perms.every((p) => can(p)) ? children : fallback
}
