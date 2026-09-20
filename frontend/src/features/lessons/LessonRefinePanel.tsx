'use client'

import { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Check, RefreshCw } from 'lucide-react'
import { toast } from '@app/ui'
import { Button, Field, Textarea, UaDialog } from '@/components/ua'
import { JobProgressCard } from '@/features/_shared/JobProgressCard'
import { useRefineLesson, useUpdateLesson } from './hooks'

interface LessonRefinePanelProps {
  lessonId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called with the proposed fields once applied, so the editor can merge
   *  them into its draft (the draft never re-syncs from the cache on its own). */
  onApplied?: (proposed: Record<string, unknown>) => void
}

const FIELDS = ['title', 'objectives', 'materials', 'activities', 'homework', 'boardPlan'] as const

/**
 * Rework a lesson in words: say what should change, see what would change,
 * then apply it or drop it. Opens as a side panel beside the plan.
 */
export function LessonRefinePanel({ lessonId, open, onOpenChange, onApplied }: LessonRefinePanelProps) {
  const t = useTranslations('content.lessons')
  const tc = useTranslations('content.common')
  const common = useTranslations('common')
  const [instruction, setInstruction] = useState('')
  const refine = useRefineLesson(lessonId)
  const update = useUpdateLesson()

  // When the job completes, its result is the proposed lesson.
  const proposed = useMemo(() => {
    if (refine.job?.status !== 'completed') return null
    return (refine.job.result as Record<string, unknown> | undefined) ?? null
  }, [refine.job])
  const preview = (refine.job?.result as { preview?: string } | undefined)?.preview ?? null
  const running = refine.isPending || refine.job?.status === 'queued' || refine.job?.status === 'active'

  useEffect(() => {
    if (!open) {
      refine.reset()
      setInstruction('')
    }
  }, [open, refine])

  const run = () => refine.refine({ instruction, mode: 'overwrite' })

  function apply() {
    if (!proposed) return
    update.mutate(
      { id: lessonId, body: proposed },
      {
        onSuccess: () => {
          onApplied?.(proposed)
          toast.success(tc('saved'))
          onOpenChange(false)
        },
      },
    )
  }

  return (
    <UaDialog
      open={open}
      onOpenChange={onOpenChange}
      variant="side"
      title={t('refinePanelTitle')}
      description={t('refineBody')}
      closeLabel={common('close')}
      footer={
        proposed ? (
          <>
            <Button
              onClick={() => {
                refine.reset()
              }}
            >
              {t('refineDiscard')}
            </Button>
            <Button tone="primary" icon={<Check size={17} aria-hidden="true" />} busy={update.isPending} onClick={apply}>
              {t('refineApplyChanges')}
            </Button>
          </>
        ) : (
          <Button
            tone="primary"
            icon={<RefreshCw size={17} aria-hidden="true" />}
            busy={running}
            disabled={!instruction.trim() || running}
            onClick={run}
          >
            {running ? tc('thinking') : t('refineSubmit')}
          </Button>
        )
      }
    >
      <div className="ua-stack">
        <Field label={t('refineInstructionLabel')}>
          <Textarea
            value={instruction}
            onChange={(event) => setInstruction(event.target.value)}
            placeholder={t('refineInstructionPlaceholder')}
            rows={5}
            disabled={running || Boolean(proposed)}
          />
        </Field>

        {refine.jobId && !proposed ? (
          <JobProgressCard bare job={refine.job ?? null} previewText={preview} failedTitle={tc('saveFailed')} onRetry={run} />
        ) : null}

        {proposed ? (
          <div className="ua-diff-list">
            <h3 className="ua-subhead">{t('refineDiffTitle')}</h3>
            <dl>
              {FIELDS.map((field) => {
                const next = proposed[field]
                if (next == null) return null
                const text = Array.isArray(next)
                  ? next
                      .map((item) =>
                        typeof item === 'string'
                          ? item
                          : typeof item === 'object' && item && 'title' in item
                            ? String((item as { title?: unknown }).title ?? '')
                            : '',
                      )
                      .filter(Boolean)
                      .join(' • ')
                  : typeof next === 'string'
                    ? next
                    : ''
                if (!text) return null
                return (
                  <div key={field}>
                    <dt>{t(`refineFields.${field}`)}</dt>
                    <dd>{text}</dd>
                  </div>
                )
              })}
            </dl>
          </div>
        ) : null}
      </div>
    </UaDialog>
  )
}
