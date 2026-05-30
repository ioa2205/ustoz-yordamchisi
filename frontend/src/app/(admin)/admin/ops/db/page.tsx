'use client'

import { PermissionGate } from '@/features/admin/auth/PermissionGate'
import { DbPageClient } from '@/features/admin/ops/DbPageClient'

export default function AdminOpsDbPage() {
  return (
    <PermissionGate permission="ops:db_inspect">
      <DbPageClient />
    </PermissionGate>
  )
}
