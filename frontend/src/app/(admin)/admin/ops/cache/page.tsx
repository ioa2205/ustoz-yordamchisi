'use client'

import { PermissionGate } from '@/features/admin/auth/PermissionGate'
import { CachePageClient } from '@/features/admin/ops/CachePageClient'

export default function AdminOpsCachePage() {
  return (
    <PermissionGate permission="ops:cache_admin">
      <CachePageClient />
    </PermissionGate>
  )
}
