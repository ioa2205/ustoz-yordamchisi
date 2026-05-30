'use client'

import { PermissionGate } from '@/features/admin/auth/PermissionGate'
import { FlagsPageClient } from '@/features/admin/flags/FlagsPageClient'

export default function AdminFlagsPage() {
  return (
    <PermissionGate permission="flags:read">
      <FlagsPageClient />
    </PermissionGate>
  )
}
