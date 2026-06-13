'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ChevronLeft,
  Download,
  MoreVertical,
  Sparkles,
  Trash2,
  Loader2,
  ImagePlus,
} from 'lucide-react'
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
  useDeleteLesson,
  useExportLesson,
  useLesson,
  useUpdateLesson,
} from './hooks'
import { LessonRefinePanel } from './LessonRefinePanel'
import { InlineList } from '@/features/_shared/InlineList'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { StickyActionBar } from '@/features/_shared/StickyActionBar'
import { Reveal } from '@/lib/motion'

interface LessonEditorProps {
  lessonId: string
}

interface LessonShape {
  id?: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  language?: string | null
  objectives?: string[]
  materials?: string[]
  activities?: Array<{
    title?: string
    description?: string
    durationMinutes?: number
    [k: string]: unknown
  }>
  homework?: string | null
  boardPlan?: string | null
  imageUrl?: string | null
  tags?: string[]
}

export function LessonEditor({ lessonId }: LessonEditorProps) {
  const t = useTranslations('content.lessons')
  const tc = useTranslations('content.common')
  const { data, isLoading, isError, refetch } = useLesson(lessonId)
  const update = useUpdateLesson()
  const del = useDeleteLesson()
  const exportJob = useExportLesson(lessonId)
  const [refineOpen, setRefineOpen] = useState(false)

  const lesson = (data ?? {}) as LessonShape

  /** Local working copy for inline edits — committed on blur. Seeded once per
   * lesson; refine results are merged in explicitly (see LessonRefinePanel). */
  const { draft, setDraft, mergeDraft } = useEntityDraft<LessonShape>(
    data as LessonShape | undefined,
    lessonId,
  )

  const exportRunning =
    exportJob.job?.status === 'queued' || exportJob.job?.status === 'active'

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

  const handleCommit = (patch: Partial<LessonShape>) => {
    update.mutate(
      { id: lessonId, body: patch as Record<string, unknown> },
      {
        onError: (err) =>
          toast.error(err instanceof Error ? err.message : tc('saveFailed')),
      },
    )
  }

  const handleDelete = () => {
    if (typeof window !== 'undefined' && !window.confirm(t('deleteConfirmBody'))) {
      return
    }
    del.mutate(lessonId, {
      onSuccess: () => {
        toast.success(tc('saved'))
        if (typeof window !== 'undefined') window.location.assign('/lessons')
      },
    })
  }

  const titleValue = draft.title ?? ''

  const activitiesPreview = useMemo(
    () =>
      (draft.activities ?? []).map((a, idx) => ({
        title: a.title ?? `${t('activities')} ${idx + 1}`,
        description: a.description ?? '',
        duration: a.durationMinutes,
      })),
    [draft.activities, t],
  )

  if (isLoading) return <LoadingState />
  if (isError) return <ErrorState title={tc('saveFailed')} onRetry={() => refetch()} />

  return (
    <PageContainer>
      <PageHeader
        title={
          <Input
            value={titleValue}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            onBlur={() => {
              if ((titleValue ?? '') !== (lesson.title ?? '')) {
                handleCommit({ title: titleValue })
              }
            }}
            aria-label={t('title')}
            className="h-auto border-0 bg-transparent p-0 text-2xl font-semibold shadow-none focus-visible:ring-0"
            placeholder={tc('untitled')}
          />
        }
        description={[lesson.subject, lesson.gradeLevel]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <div className="hidden items-center gap-2 lg:flex">
            <AppButton variant="ghost" asChild>
              <Link href="/lessons">
                <ChevronLeft className="size-4" />
                {tc('back')}
              </Link>
            </AppButton>
            <AppButton onClick={() => setRefineOpen(true)} variant="ai">
              <Sparkles className="size-4" />
              {t('refineButton')}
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

      <Reveal as="div" className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('objectives')}</CardTitle>
            </CardHeader>
            <CardContent>
              <InlineList
                value={draft.objectives ?? []}
                onChange={(next) => {
                  setDraft({ ...draft, objectives: next })
                  handleCommit({ objectives: next })
                }}
                emptyLabel={t('objectivesEmpty')}
                placeholder={t('objectives')}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('materials')}</CardTitle>
            </CardHeader>
            <CardContent>
              <InlineList
                value={draft.materials ?? []}
                onChange={(next) => {
                  setDraft({ ...draft, materials: next })
                  handleCommit({ materials: next })
                }}
                emptyLabel={t('materialsEmpty')}
                placeholder={t('materials')}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('activities')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {activitiesPreview.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('activitiesEmpty')}
                </p>
              ) : (
                <ol className="space-y-3">
                  {(draft.activities ?? []).map((activity, idx) => (
                    <li key={idx} className="rounded-md border p-3">
                      <Input
                        value={activity.title ?? ''}
                        onChange={(e) => {
                          const next = [...(draft.activities ?? [])]
                          next[idx] = { ...next[idx], title: e.target.value }
                          setDraft({ ...draft, activities: next })
                        }}
                        onBlur={() => {
                          if (draft.activities) {
                            handleCommit({ activities: draft.activities })
                          }
                        }}
                        placeholder={`${t('activities')} ${idx + 1}`}
                        className="border-0 px-0 text-sm font-medium shadow-none focus-visible:ring-0"
                      />
                      <Textarea
                        value={activity.description ?? ''}
                        onChange={(e) => {
                          const next = [...(draft.activities ?? [])]
                          next[idx] = { ...next[idx], description: e.target.value }
                          setDraft({ ...draft, activities: next })
                        }}
                        onBlur={() => {
                          if (draft.activities) {
                            handleCommit({ activities: draft.activities })
                          }
                        }}
                        rows={3}
                        className="mt-1 border-0 px-0 text-sm shadow-none focus-visible:ring-0"
                      />
                      {typeof activity.durationMinutes === 'number' ? (
                        <p className="text-xs text-muted-foreground">
                          {activity.durationMinutes} min
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('homework')}</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={draft.homework ?? ''}
                onChange={(e) => setDraft({ ...draft, homework: e.target.value })}
                onBlur={() => {
                  if ((draft.homework ?? '') !== (lesson.homework ?? '')) {
                    handleCommit({ homework: draft.homework ?? null })
                  }
                }}
                placeholder={t('homeworkEmpty')}
                rows={4}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('boardPlan')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={draft.boardPlan ?? ''}
                onChange={(e) => setDraft({ ...draft, boardPlan: e.target.value })}
                onBlur={() => {
                  if ((draft.boardPlan ?? '') !== (lesson.boardPlan ?? '')) {
                    handleCommit({ boardPlan: draft.boardPlan ?? null })
                  }
                }}
                placeholder={t('boardPlanEmpty')}
                rows={6}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('visualBoardTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {lesson.imageUrl ? (
                <a
                  href={lesson.imageUrl}
                  target="_blank"
                  rel="noopener"
                  className="block overflow-hidden rounded-md border"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={lesson.imageUrl}
                    alt={t('visualBoardTitle')}
                    className="aspect-video w-full object-cover"
                  />
                </a>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t('visualBoardEmpty')}
                </p>
              )}
              <AppButton
                variant="ai"
                size="sm"
                onClick={() =>
                  toast.info(
                    'Visual-board image generation routes through /lessons/:id/refine with mode=image — roadmap.',
                  )
                }
              >
                <ImagePlus className="size-4" />
                {t('visualBoardGenerate')}
              </AppButton>
            </CardContent>
          </Card>
        </div>
      </Reveal>

      {/* Mobile: primary AI action + overflow, anchored in the thumb zone. */}
      <StickyActionBar>
        <AppButton variant="ghost" size="icon" asChild>
          <Link href="/lessons" aria-label={tc('back')}>
            <ChevronLeft className="size-5" />
          </Link>
        </AppButton>
        <AppButton
          variant="ai"
          className="flex-1"
          onClick={() => setRefineOpen(true)}
        >
          <Sparkles className="size-4" />
          {t('refineButton')}
        </AppButton>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <AppButton variant="outline" size="icon" aria-label={tc('moreActions')}>
              {exportRunning ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <MoreVertical className="size-5" />
              )}
            </AppButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top">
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
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={handleDelete}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="size-4" />
              {tc('delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </StickyActionBar>

      <LessonRefinePanel
        lessonId={lessonId}
        open={refineOpen}
        onOpenChange={setRefineOpen}
        onApplied={(proposed) => mergeDraft(proposed as Partial<LessonShape>)}
      />
    </PageContainer>
  )
}
