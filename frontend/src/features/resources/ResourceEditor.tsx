'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { ChevronLeft, Download, Loader2, MoreVertical, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  AppButton,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ErrorState,
  Input,
  LoadingState,
  PageContainer,
  PageHeader,
  Textarea,
  toast,
} from '@app/ui'
import {
  useDeleteResource,
  useExportResource,
  useResource,
  useUpdateResource,
} from './hooks'
import { InlineList } from '@/features/_shared/InlineList'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { StickyActionBar } from '@/features/_shared/StickyActionBar'
import { Reveal } from '@/lib/motion'

interface ResourceContent {
  kind: string
  body: string
  answerKey?: string
  [k: string]: unknown
}

interface ResourceShape {
  id?: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  language?: string | null
  content?: ResourceContent
  tags?: string[]
}

export function ResourceEditor({ resourceId }: { resourceId: string }) {
  const t = useTranslations('content.resources')
  const tc = useTranslations('content.common')
  const { data, isLoading, isError, refetch } = useResource(resourceId)
  const update = useUpdateResource()
  const del = useDeleteResource()
  const exportJob = useExportResource(resourceId)
  const resource = (data ?? {}) as ResourceShape

  const { draft, setDraft } = useEntityDraft<ResourceShape>(
    data as ResourceShape | undefined,
    resourceId,
  )

  useEffect(() => {
    if (exportJob.job?.status === 'completed') {
      const r = exportJob.job.result as { url?: string } | undefined
      if (r?.url) {
        if (typeof window !== 'undefined') window.open(r.url, '_blank')
        toast.success(tc('exportReady'))
      }
      exportJob.reset()
    } else if (exportJob.job?.status === 'failed') {
      toast.error(exportJob.job.error?.message ?? tc('exportFailed'))
      exportJob.reset()
    }
  }, [exportJob, tc])

  const commit = (patch: Partial<ResourceShape>) => {
    update.mutate(
      { id: resourceId, body: patch as Record<string, unknown> },
      {
        onError: (err) =>
          toast.error(err instanceof Error ? err.message : tc('saveFailed')),
      },
    )
  }

  const handleDelete = () => {
    if (typeof window !== 'undefined' && !window.confirm(tc('delete'))) return
    del.mutate(resourceId, {
      onSuccess: () => {
        toast.success(tc('saved'))
        if (typeof window !== 'undefined') window.location.assign('/resources')
      },
    })
  }

  if (isLoading) return <LoadingState />
  if (isError) return <ErrorState title={tc('saveFailed')} onRetry={() => refetch()} />

  const content: ResourceContent = draft.content ?? { kind: 'WORKSHEET', body: '' }
  const exportRunning =
    exportJob.job?.status === 'queued' || exportJob.job?.status === 'active'

  return (
    <PageContainer>
      <PageHeader
        title={
          <Input
            value={draft.title ?? ''}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            onBlur={() => {
              if ((draft.title ?? '') !== (resource.title ?? '')) {
                commit({ title: draft.title ?? '' })
              }
            }}
            aria-label="Title"
            className="h-auto border-0 bg-transparent p-0 text-2xl font-semibold shadow-none focus-visible:ring-0"
            placeholder={tc('untitled')}
          />
        }
        description={[resource.subject, resource.gradeLevel].filter(Boolean).join(' · ')}
        actions={
          <div className="hidden items-center gap-2 lg:flex">
            <AppButton variant="ghost" asChild>
              <Link href="/resources">
                <ChevronLeft className="size-4" />
                {tc('back')}
              </Link>
            </AppButton>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <AppButton variant="outline" disabled={exportRunning}>
                  {exportRunning ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Download className="size-4" />
                  )}
                  {exportRunning ? tc('exporting') : tc('exportButton')}
                </AppButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={() => exportJob.exportAs({ format: 'pdf' })}
                  disabled={exportRunning}
                >
                  {tc('exportPdf')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => exportJob.exportAs({ format: 'docx' })}
                  disabled={exportRunning}
                >
                  {tc('exportDocx')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <AppButton variant="ghost" onClick={handleDelete}>
              <Trash2 className="size-4" />
            </AppButton>
          </div>
        }
      />

      <Reveal as="div" className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('body')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={content.body ?? ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                content: { ...content, body: e.target.value },
              })
            }
            onBlur={() => {
              const next = { ...content, body: draft.content?.body ?? '' }
              if ((resource.content?.body ?? '') !== next.body) {
                commit({ content: next })
              }
            }}
            rows={14}
            className="font-mono text-sm"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('answerKey')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={content.answerKey ?? ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                content: { ...content, answerKey: e.target.value },
              })
            }
            onBlur={() => {
              const next = { ...content, answerKey: draft.content?.answerKey ?? '' }
              if ((resource.content?.answerKey ?? '') !== (next.answerKey ?? '')) {
                commit({ content: next })
              }
            }}
            placeholder={t('answerKeyPlaceholder')}
            rows={6}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tc('tagsFilter')}</CardTitle>
        </CardHeader>
        <CardContent>
          <InlineList
            value={draft.tags ?? []}
            onChange={(next) => {
              setDraft({ ...draft, tags: next })
              commit({ tags: next })
            }}
            placeholder={tc('tagsFilter')}
            emptyLabel="—"
          />
        </CardContent>
      </Card>
      </Reveal>

      <StickyActionBar>
        <AppButton variant="ghost" size="icon" asChild>
          <Link href="/resources" aria-label={tc('back')}>
            <ChevronLeft className="size-5" />
          </Link>
        </AppButton>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <AppButton variant="outline" className="flex-1" disabled={exportRunning}>
              {exportRunning ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              {exportRunning ? tc('exporting') : tc('exportButton')}
            </AppButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top">
            <DropdownMenuItem
              onSelect={() => exportJob.exportAs({ format: 'pdf' })}
              disabled={exportRunning}
            >
              <Download className="size-4" />
              {tc('exportPdf')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => exportJob.exportAs({ format: 'docx' })}
              disabled={exportRunning}
            >
              <Download className="size-4" />
              {tc('exportDocx')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <AppButton
          variant="outline"
          size="icon"
          onClick={handleDelete}
          aria-label={tc('delete')}
          className="text-destructive"
        >
          <Trash2 className="size-5" />
        </AppButton>
      </StickyActionBar>
    </PageContainer>
  )
}
