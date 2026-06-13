'use client'

import { useEffect, useMemo, useState } from 'react'
import { Sparkles, Check, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  AppButton,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Textarea,
  toast,
} from '@app/ui'
import { useRefineLesson, useUpdateLesson } from './hooks'
import { JobProgressCard } from '@/features/_shared/JobProgressCard'

interface LessonRefinePanelProps {
  lessonId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called with the AI-proposed fields after the user applies them, so the
   * editor can merge them into its local draft (the draft is not auto-synced
   * from the query cache — see useEntityDraft). */
  onApplied?: (proposed: Record<string, unknown>) => void
}

export function LessonRefinePanel({
  lessonId,
  open,
  onOpenChange,
  onApplied,
}: LessonRefinePanelProps) {
  const t = useTranslations('content.lessons')
  const tc = useTranslations('content.common')
  const [instruction, setInstruction] = useState('')
  const refine = useRefineLesson(lessonId)
  const update = useUpdateLesson()

  /** When the refine job completes, the result holds the proposed lesson. */
  const proposed = useMemo(() => {
    if (refine.job?.status !== 'completed') return null
    const r = refine.job.result as Record<string, unknown> | undefined
    return r ?? null
  }, [refine.job])

  /** Optional token-by-token preview emitted while the refine job streams. */
  const refinePreview = useMemo(() => {
    const r = refine.job?.result as { preview?: string } | undefined
    return r?.preview ?? null
  }, [refine.job])

  const refineRunning =
    refine.isPending ||
    refine.job?.status === 'queued' ||
    refine.job?.status === 'active'

  useEffect(() => {
    if (!open) {
      refine.reset()
      setInstruction('')
    }
  }, [open, refine])

  const handleApply = () => {
    if (!proposed) return
    update.mutate(
      { id: lessonId, body: proposed },
      {
        onSuccess: () => {
          onApplied?.(proposed)
          toast.success(tc('saved'))
          onOpenChange(false)
        },
        onError: (err) =>
          toast.error(err instanceof Error ? err.message : tc('saveFailed')),
      },
    )
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full max-w-md flex-col gap-4 overflow-y-auto"
      >
        <SheetHeader>
          <span className="flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.24em] text-ai-strong dark:text-ai">
            <Sparkles className="size-3.5" aria-hidden="true" />
            {t('refineButton')}
          </span>
          <SheetTitle>{t('refinePanelTitle')}</SheetTitle>
          <SheetDescription>{t('refineInstructionLabel')}</SheetDescription>
        </SheetHeader>

        <Textarea
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder={t('refineInstructionPlaceholder')}
          rows={5}
          disabled={refineRunning}
        />

        <AppButton
          variant="ai"
          onClick={() => refine.refine({ instruction, mode: 'overwrite' })}
          disabled={!instruction.trim() || refineRunning}
        >
          <Sparkles className="size-4" />
          {refineRunning ? t('generating') : t('refineSubmit')}
        </AppButton>

        {refine.jobId && !proposed ? (
          <JobProgressCard
            job={refine.job}
            previewText={refinePreview}
            failedTitle={tc('saveFailed')}
            onRetry={() => refine.refine({ instruction, mode: 'overwrite' })}
          />
        ) : null}

        {proposed ? (
          <div className="space-y-3 rounded-md border p-3">
            <p className="text-xs font-medium uppercase text-muted-foreground">
              {t('refineDiffTitle')}
            </p>
            <DiffSummary proposed={proposed} />
            <div className="flex items-center gap-2 pt-2">
              <AppButton size="sm" onClick={handleApply} disabled={update.isPending}>
                <Check className="size-4" />
                {t('refineApplyChanges')}
              </AppButton>
              <AppButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  refine.reset()
                  setInstruction('')
                }}
              >
                <X className="size-4" />
                {t('refineDiscard')}
              </AppButton>
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

/** Lightweight preview of the AI-proposed lesson fields. Real diff UI is a roadmap item. */
function DiffSummary({ proposed }: { proposed: Record<string, unknown> }) {
  const fields = ['title', 'objectives', 'materials', 'activities', 'homework', 'boardPlan'] as const
  return (
    <ul className="space-y-2 text-xs">
      {fields.map((field) => {
        const next = proposed[field]
        if (next == null) return null
        const preview = Array.isArray(next)
          ? next.length === 0
            ? '(empty)'
            : next.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))).join(' · ')
          : typeof next === 'string'
            ? next
            : JSON.stringify(next)
        return (
          <li key={field}>
            <span className="font-medium uppercase text-muted-foreground">{field}:</span>{' '}
            <span className="line-clamp-3">{preview}</span>
          </li>
        )
      })}
    </ul>
  )
}
