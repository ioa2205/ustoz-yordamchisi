'use client'

import { useEffect, useMemo, useState } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import { Loader2, Save } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
  toast,
} from '@app/ui'
import { Can } from '../auth/Can'
import { useAdminPermissions } from '../auth/use-admin-permissions'
import {
  useActiveGrants,
  usePermissionCatalog,
  usePermissionMutations,
  useRoleMatrix,
} from '../hooks'
import { PERMISSION_KEYS, type Role } from '../api/types'
import { Reveal } from '@/lib/motion'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { NewGrantDialog } from './NewGrantDialog'

export function PermissionsPageClient() {
  const t = useTranslations('admin')
  return (
    <div className="space-y-4 p-4 sm:p-6">
      <Reveal>
        <AdminPageHeader eyebrow={t('navGroups.people')} title={t('nav.permissions')} />
      </Reveal>
      <Tabs defaultValue="roles">
        <TabsList>
          <TabsTrigger value="roles">{t('permissionsPage.rolesTab')}</TabsTrigger>
          <TabsTrigger value="grants">{t('permissionsPage.grantsTab')}</TabsTrigger>
        </TabsList>
        <TabsContent value="roles">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_18rem]">
            <RoleMatrix />
            <PermissionCatalog />
          </div>
        </TabsContent>
        <TabsContent value="grants">
          <ActiveGrants />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function RoleMatrix() {
  const t = useTranslations('admin')
  const { isSuperadmin } = useAdminPermissions()
  const matrix = useRoleMatrix()
  const { updateRole } = usePermissionMutations()
  const [draft, setDraft] = useState<Record<string, Set<string>>>({})

  useEffect(() => {
    if (!matrix.data) return
    const next: Record<string, Set<string>> = {}
    for (const row of matrix.data) next[row.role] = new Set(row.permissionKeys)
    setDraft(next)
  }, [matrix.data])

  const roles = useMemo(() => (matrix.data ?? []).map((r) => r.role), [matrix.data])

  if (matrix.isLoading) return <Skeleton className="h-96 w-full" />

  const serverFor = (role: string) =>
    new Set(matrix.data?.find((r) => r.role === role)?.permissionKeys ?? [])
  const isDirty = (role: string) => {
    const d = draft[role] ?? new Set()
    const s = serverFor(role)
    return d.size !== s.size || [...d].some((k) => !s.has(k))
  }

  const toggle = (role: string, key: string) =>
    setDraft((prev) => {
      const set = new Set(prev[role] ?? [])
      if (set.has(key)) set.delete(key)
      else set.add(key)
      return { ...prev, [role]: set }
    })

  const save = (role: Role) =>
    updateRole.mutate(
      { role, permissionKeys: [...(draft[role] ?? new Set())] },
      { onSuccess: () => toast.success(t('permissionsPage.roleSaved')) },
    )

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t('permissionsPage.matrixTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="px-0">
        <div className="max-h-[62vh] overflow-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 top-0 z-20 border-b border-border bg-card px-3 py-2.5 text-left text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  {t('permissionsPage.permission')}
                </th>
                {roles.map((role) => (
                  <th
                    key={role}
                    className="sticky top-0 z-10 whitespace-nowrap border-b border-border bg-card px-2 py-2.5 text-center text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground"
                  >
                    {t.has(`roles.${role}`) ? t(`roles.${role}`) : role}
                    {isSuperadmin && isDirty(role) && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="ml-1 size-6"
                        aria-label={t('permissionsPage.saveRole')}
                        onClick={() => save(role)}
                        disabled={updateRole.isPending}
                      >
                        {updateRole.isPending ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Save className="size-3.5 text-warning" />
                        )}
                      </Button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_KEYS.map((key) => (
                <tr key={key} className="border-t border-border hover:bg-secondary/40">
                  <td className="sticky left-0 z-10 bg-card px-3 py-1.5 font-mono text-xs">{key}</td>
                  {roles.map((role) => (
                    <td key={role} className="px-2 py-1.5 text-center">
                      <input
                        type="checkbox"
                        className="size-4 accent-[hsl(var(--accent))]"
                        checked={draft[role]?.has(key) ?? false}
                        disabled={!isSuperadmin || role === 'SUPERADMIN'}
                        onChange={() => toggle(role, key)}
                        aria-label={`${role} ${key}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!isSuperadmin && (
          <p className="mt-3 px-3 text-xs text-muted-foreground">{t('permissionsPage.readOnly')}</p>
        )}
      </CardContent>
    </Card>
  )
}

function PermissionCatalog() {
  const t = useTranslations('admin')
  const catalog = usePermissionCatalog()
  if (catalog.isLoading) return <Skeleton className="h-96 w-full" />
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t('permissionsPage.catalog')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {(catalog.data ?? []).map((cat) => (
          <div key={cat.category}>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {cat.category}
            </p>
            <ul className="space-y-1">
              {cat.permissions.map((p) => (
                <li key={p.key} className="text-xs">
                  <span className="font-mono">{p.key}</span>
                  <span className="block text-muted-foreground">{p.description}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function ActiveGrants() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const grants = useActiveGrants()
  const { revokeGrant } = usePermissionMutations()
  const [newOpen, setNewOpen] = useState(false)

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm">{t('permissionsPage.activeGrants')}</CardTitle>
        <Can permission="grants:create">
          <Button size="sm" onClick={() => setNewOpen(true)}>
            {t('permissionsPage.newGrant')}
          </Button>
        </Can>
      </CardHeader>
      <CardContent>
        {grants.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : (grants.data ?? []).length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t('permissionsPage.noGrants')}
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {(grants.data ?? []).map((g) => (
              <li key={g.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{g.granteeEmail}</span>
                  <Badge variant="outline" className="ml-2 font-mono text-xs">
                    {g.permissionKey}
                  </Badge>
                  <span className="block truncate text-xs text-muted-foreground">{g.reason}</span>
                </span>
                <span
                  className={cn(
                    'shrink-0 text-xs',
                    new Date(g.expiresAt).getTime() - Date.now() < 3_600_000
                      ? 'text-warning'
                      : 'text-muted-foreground',
                  )}
                >
                  {format.relativeTime(new Date(g.expiresAt))}
                </span>
                <Can permission="grants:create">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => revokeGrant.mutate(g.id)}
                    disabled={revokeGrant.isPending}
                  >
                    {t('permissionsPage.revoke')}
                  </Button>
                </Can>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <NewGrantDialog open={newOpen} onOpenChange={setNewOpen} />
    </Card>
  )
}
