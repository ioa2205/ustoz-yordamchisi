'use client'

import { PermissionGate } from '@/features/admin/auth/PermissionGate'
import { ContentPageClient } from '@/features/admin/content/ContentPageClient'

export default function AdminContentPage() {
  return (
    <PermissionGate permission="content:moderate">
      <ContentPageClient />
    </PermissionGate>
  )
}
