'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useFormatter, useTranslations } from 'next-intl'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Textarea,
  toast,
} from '@app/ui'
import { Can } from '../auth/Can'
import {
  useAiCosts,
  useAiMutations,
  useAiTopUsers,
  useDashboardTrends,
  usePromptVersions,
} from '../hooks'
import { AreaChart } from '../components/charts/AreaChart'
import { Reveal } from '@/lib/motion'
import { AdminPageHeader } from '../components/AdminPageHeader'
import type { AiCostGroupBy } from '../api/types'

export function AiPageClient() {
  const t = useTranslations('admin')
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <Reveal>
        <AdminPageHeader eyebrow={t('navGroups.product')} title={t('nav.ai')} />
      </Reveal>
      <CostDashboard />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TopUsers />
        <PromptVersions />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ManualRetry />
        <BudgetOverride />
      </div>
    </div>
  )
}

function CostDashboard() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const [groupBy, setGroupBy] = useState<AiCostGroupBy>('feature')
  const costs = useAiCosts({ range: '30d', groupBy })
  const trend = useDashboardTrends({ metric: 'aiCostUsd', range: '30d' })
  const max = Math.max(...(costs.data?.rows ?? []).map((r) => r.costUsd), 1)
  const usd = (v: number) => format.number(v, { style: 'currency', currency: 'USD' })

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm">{t('aiPage.costDashboard')}</CardTitle>
        <Select value={groupBy} onValueChange={(v) => setGroupBy(v as AiCostGroupBy)}>
          <SelectTrigger className="h-8 w-32" aria-label={t('aiPage.groupBy')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="feature">{t('aiPage.byFeature')}</SelectItem>
            <SelectItem value="model">{t('aiPage.byModel')}</SelectItem>
            <SelectItem value="user">{t('aiPage.byUser')}</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {t('aiPage.total')}
          </p>
          <p className="font-display text-2xl font-medium tabular-nums">
            {usd(costs.data?.totalCostUsd ?? 0)}
          </p>
        </div>
        {trend.data && <AreaChart points={trend.data.points} formatValue={(v) => usd(v)} ariaLabel={t('aiPage.dailySpend')} />}
        {costs.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <div className="space-y-2.5">
            {(costs.data?.rows ?? []).map((row) => (
              <div key={row.key} className="space-y-1 text-xs">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-medium">{row.key}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {format.number(row.callCount)} · <span className="text-foreground">{usd(row.costUsd)}</span>
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${(row.costUsd / max) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function TopUsers() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const top = useAiTopUsers('7d', 25)
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t('aiPage.topUsers')}</CardTitle>
      </CardHeader>
      <CardContent>
        {top.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <ul className="divide-y divide-border/60 text-sm">
            {(top.data ?? []).map((u, i) => (
              <li key={u.userId ?? i} className="flex items-center gap-3 py-1.5">
                <span className="w-5 shrink-0 text-right font-mono text-xs tabular-nums text-muted-foreground">
                  {i + 1}
                </span>
                {u.userId ? (
                  <Link href={`/admin/users?focus=${u.userId}`} className="min-w-0 flex-1 truncate hover:underline">
                    {u.email ?? u.userId}
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{u.email ?? '—'}</span>
                )}
                <span className="shrink-0 font-mono tabular-nums">
                  {format.number(u.costUsd, { style: 'currency', currency: 'USD' })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function PromptVersions() {
  const t = useTranslations('admin')
  const versions = usePromptVersions()
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t('aiPage.promptVersions')}</CardTitle>
      </CardHeader>
      <CardContent>
        {versions.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : versions.data?.available ? (
          <pre className="overflow-x-auto rounded bg-muted p-2 text-xs">
            {JSON.stringify(versions.data.versions, null, 2)}
          </pre>
        ) : (
          <p className="text-sm text-muted-foreground">{t('aiPage.promptVersionsUnavailable')}</p>
        )}
      </CardContent>
    </Card>
  )
}

function ManualRetry() {
  const t = useTranslations('admin')
  const { retryJob } = useAiMutations()
  const [jobId, setJobId] = useState('')
  return (
    <Can permission="ai:retry_jobs">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t('aiPage.manualRetry')}</CardTitle>
        </CardHeader>
        <CardContent className="flex items-end gap-2">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="retry-job">{t('aiPage.jobId')}</Label>
            <Input id="retry-job" value={jobId} onChange={(e) => setJobId(e.target.value)} />
          </div>
          <Button
            onClick={() =>
              retryJob.mutate(jobId.trim(), {
                onSuccess: () => {
                  toast.success(t('aiPage.retried'))
                  setJobId('')
                },
              })
            }
            disabled={!jobId.trim() || retryJob.isPending}
          >
            {t('aiPage.retry')}
          </Button>
        </CardContent>
      </Card>
    </Can>
  )
}

function BudgetOverride() {
  const t = useTranslations('admin')
  const { overrideBudget } = useAiMutations()
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const canSubmit = Number(amount) >= 0 && amount !== '' && reason.trim().length >= 10

  return (
    <Can permission="ai:override_budget">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t('aiPage.budgetOverride')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="budget-date">{t('aiPage.date')}</Label>
              <Input id="budget-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="budget-amount">{t('aiPage.newBudget')}</Label>
              <Input
                id="budget-amount"
                type="number"
                min={0}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          </div>
          <Textarea
            rows={2}
            placeholder={t('actions.reasonPlaceholder')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button
            onClick={() =>
              overrideBudget.mutate(
                { date, newBudgetUsd: Number(amount), reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast.success(t('aiPage.budgetSet'))
                    setAmount('')
                    setReason('')
                  },
                },
              )
            }
            disabled={!canSubmit || overrideBudget.isPending}
          >
            {t('aiPage.setBudget')}
          </Button>
        </CardContent>
      </Card>
    </Can>
  )
}
