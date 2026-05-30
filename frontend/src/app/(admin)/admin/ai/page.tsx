'use client'

import { PermissionGate } from '@/features/admin/auth/PermissionGate'
import { AiPageClient } from '@/features/admin/ai/AiPageClient'

export default function AdminAiPage() {
  return (
    <PermissionGate permission="ai:view_costs">
      <AiPageClient />
    </PermissionGate>
  )
}
