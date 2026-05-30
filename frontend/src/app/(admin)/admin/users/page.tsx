'use client'

import { PermissionGate } from '@/features/admin/auth/PermissionGate'
import { UsersPageClient } from '@/features/admin/users/UsersPageClient'

export default function AdminUsersPage() {
  return (
    <PermissionGate permission="users:read">
      <UsersPageClient />
    </PermissionGate>
  )
}
