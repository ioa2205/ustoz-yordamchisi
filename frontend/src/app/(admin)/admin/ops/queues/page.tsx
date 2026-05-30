'use client'

import { PermissionGate } from '@/features/admin/auth/PermissionGate'
import { QueuesPageClient } from '@/features/admin/ops/QueuesPageClient'

export default function AdminOpsQueuesPage() {
  return (
    <PermissionGate permission="ops:queue_admin">
      <QueuesPageClient />
    </PermissionGate>
  )
}
