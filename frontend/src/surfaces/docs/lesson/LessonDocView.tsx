'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Check, ChevronDown, ClipboardCheck, FileText, Play, Presentation, Sparkles } from 'lucide-react'
import { toast } from '@app/ui'
import { Button, LinkButton, Menu, MenuLink } from '@/components/desk'
import { useAssistantStore } from '@/components/desk-shell/assistant/assistant-store'
import { lessonToText, pickLessonSnapshot } from '@/components/desk-shell/assistant/assistant-context'
import { useAssistantTarget } from '@/components/desk-shell/assistant/useAssistantTarget'
import { useEntityDraft } from '@/features/_shared/useEntityDraft'
import { useExportDownload } from '@/features/_shared/useExportDownload'
import { useClassrooms } from '@/features/classrooms/hooks'
import {
  useDeleteLesson,
  useDuplicateLesson,
  useExportLesson,
  useLesson,
  useUpdateLesson,
} from '@/features/lessons/hooks'
import { routes } from '@/lib/routes'
import { DocFrame } from '../DocFrame'
import { DocMoreMenu } from '../parts/DocMoreMenu'
import { ExportMenu } from '../parts/ExportMenu'
import {
  normalizeLessonActivities,
  saveStatusOf,
  type LessonActivityShape,
  type LessonShape,
} from '../parts/doc-helpers'
import { LessonBody } from './LessonBody'

export function LessonDocView({ lessonId }: { lessonId: string }) {
  const t = useTranslations('app.docs')
  const router = useRouter()

  const { data, isLoading, isError, refetch } = useLesson(lessonId)
  const update = useUpdateLesson()
  const del = useDeleteLesson()
  const duplicate = useDuplicateLesson()
  const exportJob = useExportLesson(lessonId)
  const exportRunning = useExportDownload(exportJob)
  const classroomsQuery = useClassrooms({ archived: false, pageSize: 50 })

  const lesson = (data ?? {}) as LessonShape
  const { draft, setDraft, mergeDraft } = useEntityDraft<LessonShape>(
    data as LessonShape | undefined,
    lessonId,
  )

  const pendingRef = useRef<Record<string, unknown>>({})
  const lastCommittedRef = useRef<LessonShape>({})
  const seededIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (data && seededIdRef.current !== lessonId) {
      seededIdRef.current = lessonId
      lastCommittedRef.current = data as LessonShape
      pendingRef.current = {}
    }
  }, [data, lessonId])

  const commit = (patch: Record<string, unknown>) => {
    for (const key of Object.keys(patch)) {
      delete pendingRef.current[key]
    }
    lastCommittedRef.current = { ...lastCommittedRef.current, ...patch } as LessonShape
    update.mutate({ id: lessonId, body: patch })
  }

  const flushRef = useRef<() => void>(() => {})
  flushRef.current = () => {
    const keys = Object.keys(pendingRef.current)
    if (keys.length === 0) return
    const body = { ...pendingRef.current }
    pendingRef.current = {}
    update.mutate({ id: lessonId, body })
  }

  useEffect(() => {
    return () => {
      flushRef.current()
    }
  }, [])

  useAssistantTarget(
    data
      ? {
          kind: 'lesson',
          id: lessonId,
          title: draft.title ?? '',
          text: lessonToText(draft),
        }
      : null,
    {
      onApplied: (proposed) => {
        mergeDraft(proposed as Partial<LessonShape>)
        lastCommittedRef.current = { ...lastCommittedRef.current, ...proposed } as LessonShape
        for (const key of Object.keys(proposed)) {
          delete pendingRef.current[key]
        }
      },
      snapshot: () => pickLessonSnapshot(draft as Record<string, unknown>),
    },
  )

  const classroomOptions = useMemo(() => {
    const items = classroomsQuery.data?.pages.flatMap((p) => p.items) ?? []
    return items.map((c) => ({ id: c.id, name: c.name }))
  }, [classroomsQuery.data])

  const activities = draft.activities ?? []
  const stageTotal = activities.reduce(
    (sum, item) => sum + (typeof item.durationMinutes === 'number' ? item.durationMinutes : 0),
    0,
  )
  const isDraft = Boolean(data) && (draft.reviewedAt ?? lesson.reviewedAt ?? null) === null
  const topic = draft.topic ?? draft.title ?? ''

  const markReady = () => {
    update.mutate(
      { id: lessonId, body: { reviewed: true } },
      {
        onSuccess: (updated) => {
          const reviewedAt =
            (updated as { reviewedAt?: string | null } | undefined)?.reviewedAt ??
            new Date().toISOString()
          setDraft((current) => ({ ...current, reviewedAt }))
          lastCommittedRef.current = { ...lastCommittedRef.current, reviewedAt }
          toast.success(t('markedReady'))
        },
      },
    )
  }

  const handleDuplicate = () => {
    duplicate.mutate(lessonId, {
      onSuccess: (copy) => {
        const copyId = typeof copy.id === 'string' ? copy.id : ''
        toast.success(t('duplicated'))
        if (copyId) router.push(routes.doc('lesson', copyId))
      },
      onError: () => {
        toast.error(t('duplicateFailed'))
      },
    })
  }

  const handleDelete = () => {
    pendingRef.current = {}
    del.mutate(lessonId, {
      onSuccess: () => router.push(routes.library({ type: 'lesson' })),
      onError: () => toast.error(t('deleteFailed')),
    })
  }

  const matchingQuery = {
    from: lessonId,
    ...(topic.trim() ? { topic: topic.trim() } : {}),
    ...(draft.classroomId ? { classroomId: draft.classroomId } : {}),
    ...(draft.subject ? { subject: draft.subject } : {}),
    ...(draft.gradeLevel ? { grade: draft.gradeLevel } : {}),
  }

  const actions = (
    <>
      {isDraft ? (
        <Button
          tone="quiet"
          size="sm"
          loading={update.isPending}
          icon={<Check size={15} strokeWidth={1.75} aria-hidden="true" />}
          onClick={markReady}
        >
          {t('markReady')}
        </Button>
      ) : null}
      <LinkButton
        tone="quiet"
        size="sm"
        icon={<Play size={15} strokeWidth={1.75} aria-hidden="true" />}
        href={routes.live({
          lesson: lessonId,
          ...(draft.classroomId ? { classroomId: draft.classroomId } : {}),
        })}
      >
        {t('teach')}
      </LinkButton>
      <Menu
        trigger={
          <Button
            tone="quiet"
            size="sm"
            icon={<Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />}
            trailingIcon={<ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />}
          >
            {t('makeMatching')}
          </Button>
        }
      >
        <MenuLink
          href={routes.create({ kind: 'slides', ...matchingQuery })}
          icon={<Presentation size={16} strokeWidth={1.75} aria-hidden="true" />}
        >
          {t('makeSlides')}
        </MenuLink>
        <MenuLink
          href={routes.create({ kind: 'quiz', ...matchingQuery })}
          icon={<ClipboardCheck size={16} strokeWidth={1.75} aria-hidden="true" />}
        >
          {t('makeQuiz')}
        </MenuLink>
        <MenuLink
          href={routes.create({ kind: 'handout', ...matchingQuery })}
          icon={<FileText size={16} strokeWidth={1.75} aria-hidden="true" />}
        >
          {t('makeHandout')}
        </MenuLink>
      </Menu>
      <ExportMenu
        formats={['pdf', 'docx']}
        onExport={(format) => exportJob.exportAs({ format })}
        running={exportRunning}
      />
      <DocMoreMenu
        title={draft.title ?? ''}
        onDuplicate={handleDuplicate}
        duplicating={duplicate.isPending}
        onDelete={handleDelete}
      />
    </>
  )

  return (
    <DocFrame
      kind="lesson"
      loading={isLoading}
      error={isError}
      onRetry={() => void refetch()}
      title={draft.title ?? ''}
      onTitleChange={(value) => {
        setDraft((current) => ({ ...current, title: value }))
        if (value.trim()) pendingRef.current.title = value.trim()
        else delete pendingRef.current.title
      }}
      onTitleCommit={() => {
        const nextTitle = (draft.title ?? '').trim()
        const prevTitle = (lastCommittedRef.current.title ?? '').trim()
        delete pendingRef.current.title
        if (nextTitle && nextTitle !== prevTitle) commit({ title: nextTitle })
      }}
      saveState={saveStatusOf(update)}
      draftBadge={isDraft}
      actions={actions}
      details={{
        classrooms: classroomOptions,
        classroomId: draft.classroomId ?? null,
        onClassroomChange: (classroomId) => {
          setDraft((current) => ({ ...current, classroomId }))
          commit({ classroomId })
        },
        subject: draft.subject,
        gradeLevel: draft.gradeLevel,
        durationMinutes: draft.durationMinutes ?? (stageTotal > 0 ? stageTotal : null),
        language: draft.language,
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,
        onRefine: () => useAssistantStore.getState().setOpen(true),
      }}
    >
      <LessonBody
        draft={draft}
        onObjectivesCommit={(next) => {
          setDraft((current) => ({ ...current, objectives: next }))
          commit({ objectives: next })
        }}
        onActivitiesChange={(next: LessonActivityShape[]) => {
          setDraft((current) => ({ ...current, activities: next }))
          pendingRef.current.activities = normalizeLessonActivities(next)
        }}
        onActivitiesBlur={() => {
          const normalized = normalizeLessonActivities(draft.activities ?? [])
          commit({ activities: normalized })
        }}
        onActivitiesCommit={(next) => {
          const normalized = normalizeLessonActivities(next)
          setDraft((current) => ({ ...current, activities: normalized }))
          commit({ activities: normalized })
        }}
        onHomeworkChange={(value) => {
          setDraft((current) => ({ ...current, homework: value }))
          pendingRef.current.homework = value.trim() ? value : null
        }}
        onHomeworkBlur={() => {
          const nextHw = draft.homework ?? ''
          const prevHw = lastCommittedRef.current.homework ?? ''
          delete pendingRef.current.homework
          if (nextHw !== prevHw) commit({ homework: nextHw.trim() ? nextHw : null })
        }}
        onBoardPlanChange={(value) => {
          setDraft((current) => ({ ...current, boardPlan: value }))
          pendingRef.current.boardPlan = value.trim() ? value : null
        }}
        onBoardPlanBlur={() => {
          const nextBp = draft.boardPlan ?? ''
          const prevBp = lastCommittedRef.current.boardPlan ?? ''
          delete pendingRef.current.boardPlan
          if (nextBp !== prevBp) commit({ boardPlan: nextBp.trim() ? nextBp : null })
        }}
        onMaterialsCommit={(next) => {
          setDraft((current) => ({ ...current, materials: next }))
          commit({ materials: next })
        }}
      />
    </DocFrame>
  )
}
