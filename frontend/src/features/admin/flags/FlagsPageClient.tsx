'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { ShieldX } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Skeleton,
  Switch,
  Textarea,
  toast,
} from '@app/ui'
import { useAdminPermissions } from '../auth/use-admin-permissions'
import { Can } from '../auth/Can'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useFlagMutations, useFlags } from '../hooks'
import type { AdminFeatureFlag, FeatureFlagCohort, Role } from '../api/types'
import { Reveal } from '@/lib/motion'
import { AdminPageHeader } from '../components/AdminPageHeader'

const COHORT_ROLES: Role[] = ['TEACHER', 'STUDENT', 'SUPPORT', 'OPS', 'PRODUCT_VIEWER', 'SECURITY', 'ADMIN', 'SUPERADMIN']

export function FlagsPageClient() {
  const t = useTranslations('admin')
  const flags = useFlags()

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <Reveal>
        <AdminPageHeader eyebrow={t('navGroups.product')} title={t('nav.flags')} />
      </Reveal>
      {flags.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full rounded-lg" />
          ))}
        </div>
      ) : (flags.data ?? []).length === 0 ? (
        <p className="mt-10 text-center text-sm text-muted-foreground">{t('flags.empty')}</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(flags.data ?? []).map((flag) => (
            <FlagCard key={flag.key} flag={flag} />
          ))}
        </div>
      )}
    </div>
  )
}

function FlagCard({ flag }: { flag: AdminFeatureFlag }) {
  const t = useTranslations('admin')
  const { can } = useAdminPermissions()
  const writable = can('flags:write')
  const { update, killswitch } = useFlagMutations()

  const [rollout, setRollout] = useState(flag.rolloutPercent)
  const [killOpen, setKillOpen] = useState(false)
  const [cohort, setCohort] = useState<FeatureFlagCohort>(flag.rolloutCohort ?? {})

  useEffect(() => setRollout(flag.rolloutPercent), [flag.rolloutPercent])
  useEffect(() => setCohort(flag.rolloutCohort ?? {}), [flag.rolloutCohort])

  const commitRollout = () => {
    if (rollout !== flag.rolloutPercent) update.mutate({ key: flag.key, body: { rolloutPercent: rollout } })
  }

  const toggleRole = (role: Role) =>
    setCohort((c) => {
      const roles = new Set(c.roles ?? [])
      if (roles.has(role)) roles.delete(role)
      else roles.add(role)
      const next: FeatureFlagCohort = { ...c }
      if (roles.size) next.roles = [...roles]
      else delete next.roles
      return next
    })

  const saveCohort = () => {
    const cleaned: FeatureFlagCohort = {}
    if (cohort.roles?.length) cleaned.roles = cohort.roles
    if (cohort.userIds?.length) cleaned.userIds = cohort.userIds
    if (cohort.emailDomains?.length) cleaned.emailDomains = cohort.emailDomains
    const isEmpty = Object.keys(cleaned).length === 0
    update.mutate(
      { key: flag.key, body: { rolloutCohort: isEmpty ? null : cleaned } },
      { onSuccess: () => toast.success(t('flags.cohortSaved')) },
    )
  }

  return (
    <Card className={flag.killSwitch ? 'border-destructive/40' : undefined}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between gap-2 text-sm">
          <span className="font-mono">{flag.key}</span>
          {flag.killSwitch && (
            <Badge variant="outline" className="border-destructive/50 text-destructive">
              {t('flags.killed')}
            </Badge>
          )}
        </CardTitle>
        <p className="text-xs text-muted-foreground">{flag.description}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <Label>{t('flags.enabled')}</Label>
          <Switch
            checked={flag.enabled}
            disabled={!writable || flag.killSwitch}
            onCheckedChange={(v) => update.mutate({ key: flag.key, body: { enabled: v } })}
            aria-label={t('flags.enabled')}
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-sm">
            <Label htmlFor={`rollout-${flag.key}`}>{t('flags.rollout')}</Label>
            <span className="tabular-nums">{rollout}%</span>
          </div>
          <input
            id={`rollout-${flag.key}`}
            type="range"
            min={0}
            max={100}
            value={rollout}
            disabled={!writable}
            onChange={(e) => setRollout(Number(e.target.value))}
            onPointerUp={commitRollout}
            onBlur={commitRollout}
            className="w-full accent-[var(--accent)]"
          />
          <p className="text-xs text-muted-foreground">{t('flags.rolloutPreview', { percent: rollout })}</p>
        </div>

        <div className="space-y-2">
          <Label>{t('flags.cohort')}</Label>
          <div className="flex flex-wrap gap-1">
            {COHORT_ROLES.map((role) => {
              const on = cohort.roles?.includes(role) ?? false
              return (
                <button
                  key={role}
                  type="button"
                  disabled={!writable}
                  onClick={() => toggleRole(role)}
                  className={`rounded-full border px-2 py-0.5 text-xs ${
                    on ? 'border-[var(--accent)] bg-accent-50 text-accent-700' : 'text-muted-foreground'
                  }`}
                >
                  {t.has(`roles.${role}`) ? t(`roles.${role}`) : role}
                </button>
              )
            })}
          </div>
          <Input
            placeholder={t('flags.emailDomains')}
            disabled={!writable}
            defaultValue={(flag.rolloutCohort?.emailDomains ?? []).join(', ')}
            onChange={(e) =>
              setCohort((c) => ({
                ...c,
                emailDomains: e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              }))
            }
          />
          <Textarea
            rows={2}
            placeholder={t('flags.userIds')}
            disabled={!writable}
            defaultValue={(flag.rolloutCohort?.userIds ?? []).join('\n')}
            onChange={(e) =>
              setCohort((c) => ({
                ...c,
                userIds: e.target.value
                  .split(/[\n,]/)
                  .map((s) => s.trim())
                  .filter(Boolean),
              }))
            }
          />
          {writable && (
            <Button size="sm" variant="outline" onClick={saveCohort} disabled={update.isPending}>
              {t('flags.saveCohort')}
            </Button>
          )}
        </div>

        <Can permission="flags:killswitch">
          <Button
            variant={flag.killSwitch ? 'outline' : 'destructive'}
            size="sm"
            className="w-full"
            onClick={() => setKillOpen(true)}
          >
            <ShieldX className="mr-2 size-4" />
            {flag.killSwitch ? t('flags.unkill') : t('flags.kill')}
          </Button>
        </Can>
      </CardContent>

      <ConfirmDialog
        open={killOpen}
        onOpenChange={setKillOpen}
        title={flag.killSwitch ? t('flags.unkillTitle') : t('flags.killTitle')}
        description={t('flags.killDescription', { key: flag.key })}
        confirmLabel={flag.killSwitch ? t('flags.unkill') : t('flags.kill')}
        variant={flag.killSwitch ? 'default' : 'destructive'}
        onConfirm={async () => {
          await killswitch.mutateAsync({ key: flag.key, enabled: !flag.killSwitch })
        }}
      />
    </Card>
  )
}
