import type { Role } from '@prisma/client'

export interface PermissionCatalogEntry {
  key: string
  description: string
}

export interface PermissionCategory {
  category: string
  permissions: PermissionCatalogEntry[]
}

export interface RolePermissionMapping {
  role: Role
  permissionKeys: string[]
}

export interface AdminGrantInfo {
  id: string
  granteeId: string
  granteeEmail: string
  permissionKey: string
  reason: string
  granterId: string
  expiresAt: string
  revokedAt: string | null
  createdAt: string
}
