'use client'

import { PermissionGate } from '@/features/admin/auth/PermissionGate'
import { GdprPageClient } from '@/features/admin/gdpr/GdprPageClient'

export default function AdminGdprPage() {
  return (
    <PermissionGate permission="gdpr:export">
      <GdprPageClient />
    </PermissionGate>
  )
}
