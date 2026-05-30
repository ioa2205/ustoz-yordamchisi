import {
  LayoutDashboard,
  Users,
  ScrollText,
  ShieldCheck,
  Flag,
  FileWarning,
  Bot,
  Server,
  Database,
  Boxes,
  FileLock2,
  Bookmark,
  type LucideIcon,
} from 'lucide-react'
import type { PermissionKey } from '../api/types'

export interface AdminNavItem {
  /** Stable key, also the i18n label key under `admin.nav.<key>`. */
  key: string
  href: string
  icon: LucideIcon
  /** If set, the item is hidden unless the admin holds this permission. */
  permission?: PermissionKey
}

export interface AdminNavGroup {
  /** i18n label key under `admin.navGroups.<key>`. */
  key: string
  items: AdminNavItem[]
}

export const adminNav: AdminNavGroup[] = [
  {
    key: 'overview',
    items: [{ key: 'overview', href: '/admin/overview', icon: LayoutDashboard }],
  },
  {
    key: 'people',
    items: [
      { key: 'users', href: '/admin/users', icon: Users, permission: 'users:read' },
      { key: 'audit', href: '/admin/audit', icon: ScrollText, permission: 'audit:read' },
      { key: 'permissions', href: '/admin/permissions', icon: ShieldCheck },
    ],
  },
  {
    key: 'product',
    items: [
      { key: 'flags', href: '/admin/flags', icon: Flag, permission: 'flags:read' },
      { key: 'content', href: '/admin/content', icon: FileWarning, permission: 'content:moderate' },
      { key: 'ai', href: '/admin/ai', icon: Bot, permission: 'ai:view_costs' },
    ],
  },
  {
    key: 'infra',
    items: [
      { key: 'ops', href: '/admin/ops/queues', icon: Server, permission: 'ops:queue_admin' },
      { key: 'opsDb', href: '/admin/ops/db', icon: Database, permission: 'ops:db_inspect' },
      { key: 'opsCache', href: '/admin/ops/cache', icon: Boxes, permission: 'ops:cache_admin' },
      { key: 'gdpr', href: '/admin/gdpr', icon: FileLock2, permission: 'gdpr:export' },
    ],
  },
  {
    key: 'views',
    items: [{ key: 'savedViews', href: '/admin/saved-views', icon: Bookmark }],
  },
]

/** Flat list of every admin route, for the command palette "Navigate" section. */
export const adminNavFlat: AdminNavItem[] = adminNav.flatMap((g) => g.items)
