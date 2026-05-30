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

  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t('ops.cacheTitle')}</h1>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t('ops.cacheStats')}</CardTitle>
        </CardHeader>
        <CardContent>
          {stats.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label={t('ops.memory')} value={stats.data?.usedMemory ?? '—'} />
              <Stat
                label={t('ops.memoryPct')}
                value={
                  stats.data?.usedMemoryPercent != null
                    ? `${format.number(stats.data.usedMemoryPercent, { maximumFractionDigits: 1 })}%`
                    : '—'
                }
              />
              <Stat label={t('ops.clients')} value={format.number(stats.data?.connectedClients ?? 0)} />
              <Stat
                label={t('ops.hitRate')}
                value={
                  stats.data?.hitRate != null
                    ? `${format.number(stats.data.hitRate * 100, { maximumFractionDigits: 1 })}%`
                    : '—'
                }
              />
            </div>
          )}
        </CardContent>
      </Card>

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

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}
