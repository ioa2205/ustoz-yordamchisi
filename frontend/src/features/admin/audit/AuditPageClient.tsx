'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useFormatter, useTranslations } from 'next-intl'
import { ChevronDown, ChevronRight, Download } from 'lucide-react'
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  cn,
} from '@app/ui'
import { Can } from '../auth/Can'
import { useAdminAudit, useAuditActions } from '../hooks'
import { adminApi } from '../api/client'
import { SavedViewsMenu } from '../saved-views/SavedViewsMenu'
import { ExportProgressDialog } from '../exports/ExportProgressDialog'
import { useDebounce } from '../lib/use-debounce'
import { JsonDiff } from './JsonDiff'
import type { AuditSearchQuery } from '../api/types'

const ALL = '__all__'

export function AuditPageClient() {
  const t = useTranslations('admin')
  const format = useFormatter()
  const [filters, setFilters] = useState<AuditSearchQuery>({})
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search, 250)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [exportJobId, setExportJobId] = useState<string | null>(null)
  const [exportOpen, setExportOpen] = useState(false)

  const effective: AuditSearchQuery = { ...filters, ...(debounced ? { q: debounced } : {}) }
  const audit = useAdminAudit(effective)
  const actions = useAuditActions()
  const rows = audit.data?.pages.flatMap((p) => p.data) ?? []

  const createExport = useMutation({
    mutationFn: () => {
      const { cursor: _c, limit: _l, ...filter } = effective
      return adminApi.audit.createExport(filter)
    },
    onSuccess: (res) => {
      setExportJobId(res.jobId)
      setExportOpen(true)
    },
  })

  const toggleExpand = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const actionLabel = (action: string) =>
    t.has(`auditActions.${action}`) ? t(`auditActions.${action}`) : action

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t('nav.audit')}</h1>

      <div className="sticky top-14 z-20 mt-2 flex flex-wrap items-center gap-2 border-b border-border/60 bg-background/80 py-3 backdrop-blur">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('audit.searchPlaceholder')}
          className="min-w-48 flex-1"
          aria-label={t('audit.searchPlaceholder')}
        />
        <Select
          value={filters.action ?? ALL}
          onValueChange={(v) =>
            setFilters((f) => {
              const next = { ...f }
              if (v === ALL) delete next.action
              else next.action = v
              return next
            })
          }
        >
          <SelectTrigger className="w-52" aria-label={t('audit.filterAction')}>
            <SelectValue placeholder={t('audit.filterAction')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t('audit.allActions')}</SelectItem>
            {(actions.data ?? []).map((a) => (
              <SelectItem key={a.action} value={a.action}>
                {actionLabel(a.action)} ({a.count})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.impersonating === undefined ? ALL : String(filters.impersonating)}
          onValueChange={(v) =>
            setFilters((f) => {
              const next = { ...f }
              if (v === ALL) delete next.impersonating
              else next.impersonating = v === 'true'
              return next
            })
          }
        >
          <SelectTrigger className="w-40" aria-label={t('audit.filterImpersonating')}>
            <SelectValue placeholder={t('audit.filterImpersonating')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t('audit.impersonatingAll')}</SelectItem>
            <SelectItem value="true">{t('audit.impersonatingYes')}</SelectItem>
            <SelectItem value="false">{t('audit.impersonatingNo')}</SelectItem>
          </SelectContent>
        </Select>

        <SavedViewsMenu
          kind="audit"
          currentFilter={filters as Record<string, unknown>}
          onLoad={(f) => setFilters(f as AuditSearchQuery)}
        />
        <Can permission="audit:export">
          <Button
            variant="outline"
            size="sm"
            onClick={() => createExport.mutate()}
            disabled={createExport.isPending}
          >
            <Download className="mr-2 size-4" />
            {t('audit.export')}
          </Button>
        </Can>
      </div>

      <div className="mt-4 rounded-md border">
        {audit.isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">{t('audit.empty')}</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {rows.map((entry) => {
              const isOpen = expanded.has(entry.id)
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => toggleExpand(entry.id)}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent-50/40"
                    aria-expanded={isOpen}
                  >
                    {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                    <Avatar className="size-6">
                      <AvatarFallback className="text-[10px]">
                        {entry.adminId.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-medium">{actionLabel(entry.action)}</span>
                    {entry.impersonating && (
                      <Badge variant="outline" className="border-red-300 text-red-600">
                        {t('audit.impersonatingBadge')}
                      </Badge>
                    )}
                    {entry.targetId && (
                      <span className="truncate text-muted-foreground">
                        {entry.targetType}:{entry.targetId.slice(0, 8)}
                      </span>
                    )}
                    <time
                      className="ml-auto shrink-0 text-xs text-muted-foreground"
                      dateTime={entry.createdAt}
                    >
                      {format.dateTime(new Date(entry.createdAt), { dateStyle: 'short', timeStyle: 'short' })}
                    </time>
                  </button>
                  {isOpen && (
                    <div className="space-y-2 px-10 pb-3 text-sm">
                      {entry.reason && (
                        <p>
                          <span className="text-muted-foreground">{t('audit.reason')}:</span> {entry.reason}
                        </p>
                      )}
                      <JsonDiff before={entry.before} after={entry.after} />
                      <p className="text-xs text-muted-foreground">
                        {entry.ipAddress} · {entry.requestId}
                      </p>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {audit.hasNextPage && (
          <div className="border-t p-3 text-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => audit.fetchNextPage()}
              disabled={audit.isFetchingNextPage}
            >
              {t('drawer.loadMore')}
            </Button>
          </div>
        )}
      </div>

      <ExportProgressDialog
        jobId={exportJobId}
        kind="audit"
        open={exportOpen}
        onOpenChange={setExportOpen}
        title={t('audit.exportTitle')}
      />
    </div>
  )
}
