'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ChevronLeft,
  Download,
  Loader2,
  Plus,
  Trash2,
  Copy,
  Palette,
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
  DropdownMenuTrigger,
  ErrorState,
  Input,
  Label,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
  cn,
} from '@app/ui'
import {
  useDeletePresentation,
  useExportPresentation,
  usePresentation,
  useUpdatePresentation,
} from './hooks'
import { SlidePreview, type SlideShape } from './SlidePreview'
import { SLIDE_THEME_IDS, type SlideThemeId } from './themes'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { StickyActionBar } from '@/features/_shared/StickyActionBar'
import { Reveal } from '@/lib/motion'

interface PresentationShape {
  id?: string
  title?: string | null
  subject?: string | null
  gradeLevel?: string | null
  slides?: SlideShape[]
  themeId?: SlideThemeId
  tags?: string[]
}

const DEFAULT_SLIDE: SlideShape = {
  title: '',
  bullets: [],
  notes: '',
}

export function PresentationEditor({ presentationId }: { presentationId: string }) {
  const t = useTranslations('content.presentations')
  const tc = useTranslations('content.common')
  const { data, isLoading, isError, refetch } = usePresentation(presentationId)
  const update = useUpdatePresentation()
  const del = useDeletePresentation()
  const exportJob = useExportPresentation(presentationId)

  const presentation = (data ?? {}) as PresentationShape
  const { draft, setDraft } = useEntityDraft<PresentationShape>(
    data as PresentationShape | undefined,
    presentationId,
  )
  const [selected, setSelected] = useState(0)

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

  const slides = useMemo(() => draft.slides ?? [], [draft.slides])
  const themeId: SlideThemeId = draft.themeId ?? 'ocean'
  const current = slides[selected]

  const commit = (patch: Partial<PresentationShape>) => {
    update.mutate(
      { id: presentationId, body: patch as Record<string, unknown> },
      {
        onError: (err) =>
          toast.error(err instanceof Error ? err.message : tc('saveFailed')),
      },
    )
  }

  const handleDelete = () => {
    if (typeof window !== 'undefined' && !window.confirm(tc('delete'))) return
    del.mutate(presentationId, {
      onSuccess: () => {
        toast.success(tc('saved'))
        if (typeof window !== 'undefined') window.location.assign('/presentations')
      },
    })
  }

  const updateSlide = (idx: number, patch: Partial<SlideShape>) => {
    const next = slides.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    setDraft({ ...draft, slides: next })
  }
  const commitSlides = (next: SlideShape[]) => {
    setDraft({ ...draft, slides: next })
    commit({ slides: next })
  }

  if (isLoading) return <LoadingState />
  if (isError) return <ErrorState title={tc('saveFailed')} onRetry={() => refetch()} />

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
              if ((draft.title ?? '') !== (presentation.title ?? '')) {
                commit({ title: draft.title ?? '' })
              }
            }}
            aria-label="Title"
            className="h-auto border-0 bg-transparent p-0 text-2xl font-semibold shadow-none focus-visible:ring-0"
            placeholder={tc('untitled')}
          />
        }
        description={[presentation.subject, presentation.gradeLevel]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <div className="hidden items-center gap-2 lg:flex">
            <AppButton variant="ghost" asChild>
              <Link href="/presentations">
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
                  onSelect={() => exportJob.exportAs({ format: 'pptx' })}
                  disabled={exportRunning}
                >
                  {tc('exportPptx')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => exportJob.exportAs({ format: 'pdf' })}
                  disabled={exportRunning}
                >
                  {tc('exportPdf')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <AppButton variant="ghost" onClick={handleDelete}>
              <Trash2 className="size-4" />
            </AppButton>
          </div>
        }
      />

      <Reveal as="div" className="grid gap-4 lg:grid-cols-[14rem_1fr_18rem]">
        {/* Left rail: slide thumbnails */}
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm">{t('slidesPanelLabel')}</CardTitle>
            <AppButton
              size="sm"
              variant="ghost"
              onClick={() => {
                const next = [...slides, { ...DEFAULT_SLIDE }]
                commitSlides(next)
                setSelected(next.length - 1)
              }}
            >
              <Plus className="size-3.5" />
            </AppButton>
          </CardHeader>
          <CardContent className="p-2">
            <ScrollArea className="h-[60vh]">
              <ol className="space-y-2 px-1">
                {slides.map((slide, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => setSelected(idx)}
                      className={cn(
                        'block w-full rounded-md border text-left outline-none transition-all',
                        idx === selected
                          ? 'ring-2 ring-accent'
                          : 'opacity-90 hover:opacity-100',
                      )}
                      aria-current={idx === selected}
                      aria-label={`Slide ${idx + 1}`}
                    >
                      <SlidePreview slide={slide} themeId={themeId} thumbnail />
                      <p className="px-2 py-1 text-xs text-muted-foreground">
                        {idx + 1}
                      </p>
                    </button>
                  </li>
                ))}
                {slides.length === 0 ? (
                  <li className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">
                    {tc('noResultsTitle')}
                  </li>
                ) : null}
              </ol>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Center: slide editor */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">
              {current
                ? `${selected + 1} / ${slides.length}`
                : t('addSlide')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {current ? (
              <>
                <SlidePreview slide={current} themeId={themeId} />
                <div className="grid gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="slide-title">{t('slideTitle')}</Label>
                    <Input
                      id="slide-title"
                      value={current.title ?? ''}
                      onChange={(e) => updateSlide(selected, { title: e.target.value })}
                      onBlur={() => commit({ slides })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="slide-bullets">{t('slideBody')}</Label>
                    <Textarea
                      id="slide-bullets"
                      rows={5}
                      value={(current.bullets ?? []).join('\n')}
                      onChange={(e) =>
                        updateSlide(selected, {
                          bullets: e.target.value
                            .split('\n')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      onBlur={() => commit({ slides })}
                      placeholder="One bullet per line"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="slide-img">{t('slideImage')}</Label>
                    <Input
                      id="slide-img"
                      value={current.imageUrl ?? ''}
                      onChange={(e) =>
                        updateSlide(selected, { imageUrl: e.target.value })
                      }
                      onBlur={() => commit({ slides })}
                      placeholder="https://…"
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <AppButton
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const next = [...slides]
                        next.splice(selected + 1, 0, { ...current })
                        commitSlides(next)
                        setSelected(selected + 1)
                      }}
                    >
                      <Copy className="size-4" />
                      {t('duplicateSlide')}
                    </AppButton>
                    <AppButton
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (slides.length === 1) {
                          toast.error('Cannot delete the last slide')
                          return
                        }
                        const next = slides.filter((_, i) => i !== selected)
                        commitSlides(next)
                        setSelected(Math.max(0, selected - 1))
                      }}
                    >
                      <Trash2 className="size-4" />
                      {t('deleteSlide')}
                    </AppButton>
                  </div>
                </div>
              </>
            ) : (
              <AppButton
                onClick={() => {
                  commitSlides([{ ...DEFAULT_SLIDE }])
                  setSelected(0)
                }}
              >
                <Plus className="size-4" />
                {t('addSlide')}
              </AppButton>
            )}
          </CardContent>
        </Card>

        {/* Right: properties */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Palette className="size-4" />
              {t('themeLabel')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select
              value={themeId}
              onValueChange={(v) => {
                setDraft({ ...draft, themeId: v as SlideThemeId })
                commit({ themeId: v as SlideThemeId })
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SLIDE_THEME_IDS.map((id) => (
                  <SelectItem key={id} value={id}>
                    {t(`theme${id.charAt(0).toUpperCase()}${id.slice(1)}` as 'themeOcean')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {current ? (
              <div className="space-y-1">
                <Label htmlFor="slide-notes">{t('slideNotes')}</Label>
                <Textarea
                  id="slide-notes"
                  rows={6}
                  value={current.notes ?? ''}
                  onChange={(e) => updateSlide(selected, { notes: e.target.value })}
                  onBlur={() => commit({ slides })}
                  placeholder="Speaker notes (not shown on the slide)"
                />
              </div>
            ) : null}
          </CardContent>
        </Card>
      </Reveal>

      <StickyActionBar>
        <AppButton variant="ghost" size="icon" asChild>
          <Link href="/presentations" aria-label={tc('back')}>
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
              onSelect={() => exportJob.exportAs({ format: 'pptx' })}
              disabled={exportRunning}
            >
              <Download className="size-4" />
              {tc('exportPptx')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => exportJob.exportAs({ format: 'pdf' })}
              disabled={exportRunning}
            >
              <Download className="size-4" />
              {tc('exportPdf')}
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
