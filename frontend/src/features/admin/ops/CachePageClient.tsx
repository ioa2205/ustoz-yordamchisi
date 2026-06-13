'use client'

import { useState } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Skeleton,
  toast,
} from '@app/ui'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useCacheStats, useOpsMutations } from '../hooks'
import { Reveal } from '@/lib/motion'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { StatTile, type StatTone } from '../components/StatTile'
import { LivePill } from '../components/LivePill'

/** Client guard mirroring the backend rule: must contain ':' and not be a bare '*'. */
function isValidPattern(p: string): boolean {
  const trimmed = p.trim()
  return trimmed.length >= 3 && trimmed.includes(':') && trimmed !== '*'
}

export function CachePageClient() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const stats = useCacheStats()
  const { deleteCacheKeys } = useOpsMutations()
  const [pattern, setPattern] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const valid = isValidPattern(pattern)

  const pct = stats.data?.usedMemoryPercent
  const memTone: StatTone = pct == null ? 'default' : pct >= 90 ? 'danger' : pct >= 75 ? 'warning' : 'default'
  const hit = stats.data?.hitRate

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <Reveal>
        <AdminPageHeader
          eyebrow={t('navGroups.infra')}
          title={t('ops.cacheTitle')}
          actions={<LivePill />}
        />
      </Reveal>

      {stats.isLoading ? (
        <Skeleton className="h-24 w-full rounded-lg" />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={t('ops.memory')} value={stats.data?.usedMemory ?? '—'} />
          <StatTile
            label={t('ops.memoryPct')}
            tone={memTone}
            value={pct != null ? `${format.number(pct, { maximumFractionDigits: 1 })}%` : '—'}
          />
          <StatTile label={t('ops.clients')} value={format.number(stats.data?.connectedClients ?? 0)} />
          <StatTile
            label={t('ops.hitRate')}
            tone={hit != null ? (hit >= 0.9 ? 'success' : 'default') : 'default'}
            value={hit != null ? `${format.number(hit * 100, { maximumFractionDigits: 1 })}%` : '—'}
          />
        </div>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t('ops.deleteKeys')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="cache-pattern">{t('ops.pattern')}</Label>
          <div className="flex gap-2">
            <Input
              id="cache-pattern"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="cache:lessons:*"
              aria-invalid={pattern.length > 0 && !valid}
            />
            <Button variant="destructive" disabled={!valid} onClick={() => setConfirmOpen(true)}>
              {t('ops.delete')}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t('ops.patternHint')}</p>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('ops.deleteKeysTitle')}
        description={t('ops.deleteKeysDescription', { pattern })}
        confirmLabel={t('ops.delete')}
        onConfirm={async () => {
          const res = await deleteCacheKeys.mutateAsync(pattern.trim())
          toast.success(t('ops.keysDeleted', { count: res.deleted }))
          setPattern('')
        }}
      />
    </div>
  )
}
