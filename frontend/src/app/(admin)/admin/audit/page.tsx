'use client'

import { PermissionGate } from '@/features/admin/auth/PermissionGate'
import { AuditPageClient } from '@/features/admin/audit/AuditPageClient'

export default function AdminAuditPage() {
  return (
    <PermissionGate permission="audit:read">
      <AuditPageClient />
    </PermissionGate>
  )
}
