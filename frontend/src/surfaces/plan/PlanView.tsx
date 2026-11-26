'use client'

import '@/styles/desk-plan.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { Assignment, SyllabusTopic, SyllabusUnit } from '@app/types'
import { toast } from '@app/ui'
import { Card, LoadingRows, useConfirm } from '@/components/desk'
import type { WidgetStatus } from '@/components/dashboard/model'
import { getFromCacheList } from '@/features/_shared/format'
import {
  useAssignments,
  useCreateAssignment,
  useDeleteAssignment,
  useGenerateAssignment,
  useSetAssignmentPublished,
  useUpdateAssignment,
} from '@/features/assignments/hooks'
import { useClassroom } from '@/features/classrooms/hooks'
import { useGradeCategories } from '@/features/grades/hooks'
import { useLessons } from '@/features/lessons/hooks'
import {
  useClassroomSyllabus,
  useCreateTopic,
  useCreateUnit,
  useDeleteTopic,
  useDeleteUnit,
  useReorderTopics,
  useReorderUnits,
  useUpdateTopic,
  useUpdateUnit,
} from '@/features/syllabus/hooks'
import { extractPlanLessons } from './plan-model'
import type {
  AssignmentFormPayload,
  GenerateAssignmentPayload,
} from './parts/AssignmentDialog'
import type { TopicFormPayload } from './parts/TopicDialog'
import type { UnitFormPayload } from './parts/UnitDialog'

const PlanContent = dynamic(() => import('./PlanContent').then((m) => m.PlanContent), {
  ssr: false,
  loading: function PlanLoading() {
    const t = useTranslations('app.common')
    return (
      <div className="yd-plan">
        <Card>
          <LoadingRows rows={5} label={t('loading')} />
        </Card>
      </div>
    )
  },
})

export function PlanView({
  classroomId,
  initialTopicId,
}: {
  classroomId: string
  initialTopicId?: string | undefined
}) {
  const t = useTranslations('app')
  const searchParams = useSearchParams()
  const confirm = useConfirm()

  const highlightedTopicId = searchParams.get('topic') ?? initialTopicId ?? null

  const [typeFilter, setTypeFilter] = useState('')
  const [unitDialogOpen, setUnitDialogOpen] = useState(false)
  const [editingUnit, setEditingUnit] = useState<SyllabusUnit | null>(null)

  const [topicDialogOpen, setTopicDialogOpen] = useState(false)
  const [editingTopic, setEditingTopic] = useState<{
    unitId: string
    topic: SyllabusTopic | null
  } | null>(null)

  const [assignmentDialogOpen, setAssignmentDialogOpen] = useState(false)
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null)
  const [defaultAssignmentTopicId, setDefaultAssignmentTopicId] = useState<string | null>(null)

  const [generateDialogOpen, setGenerateDialogOpen] = useState(false)
  const [generateFailed, setGenerateFailed] = useState(false)
  const lastGeneratePayload = useRef<GenerateAssignmentPayload | null>(null)

  const classroomQuery = useClassroom(classroomId)
  const syllabusQuery = useClassroomSyllabus(classroomId)
  const assignmentsQuery = useAssignments(
    classroomId,
    typeFilter ? { type: typeFilter } : {},
  )
  const categoriesQuery = useGradeCategories(classroomId)
  const lessonsQuery = useLessons({ classroomId })

  const createUnit = useCreateUnit(classroomId)
  const updateUnit = useUpdateUnit(classroomId)
  const deleteUnit = useDeleteUnit(classroomId)
  const reorderUnits = useReorderUnits(classroomId)

  const createTopic = useCreateTopic(classroomId)
  const updateTopic = useUpdateTopic(classroomId)
  const deleteTopic = useDeleteTopic(classroomId)
  const reorderTopics = useReorderTopics(classroomId)

  const createAssignment = useCreateAssignment(classroomId)
  const updateAssignment = useUpdateAssignment(classroomId)
  const deleteAssignment = useDeleteAssignment(classroomId)
  const setPublished = useSetAssignmentPublished(classroomId)
  const generate = useGenerateAssignment(classroomId)

  const units = syllabusQuery.data?.units ?? []
  const assignments = useMemo(
    () => getFromCacheList<Assignment>(assignmentsQuery.data?.pages),
    [assignmentsQuery.data],
  )
  const lessons = useMemo(
    () => extractPlanLessons(lessonsQuery.data?.pages),
    [lessonsQuery.data],
  )

  useEffect(() => {
    const status = generate.job?.status
    if (status === 'completed') {
      toast.success(t('plan.dialogs.generateDialog.doneToast'))
      setGenerateFailed(false)
      generate.reset()
      setGenerateDialogOpen(false)
    } else if (status === 'failed') {
      setGenerateFailed(true)
    }
  }, [generate.job?.status, generate, t])

  const status: WidgetStatus =
    syllabusQuery.isError || assignmentsQuery.isError
      ? 'error'
      : syllabusQuery.isLoading || assignmentsQuery.isLoading
        ? 'loading'
        : 'ready'

  async function handleSubmitUnit(payload: UnitFormPayload) {
    if (editingUnit) {
      await updateUnit.mutateAsync({
        id: editingUnit.id,
        body: payload,
      })
      toast.success(t('plan.dialogs.unitDialog.updatedToast'))
    } else {
      await createUnit.mutateAsync(payload)
      toast.success(t('plan.dialogs.unitDialog.createdToast'))
    }
    setUnitDialogOpen(false)
  }

  async function handleDeleteUnit(unit: SyllabusUnit) {
    const ok = await confirm({
      title: t('plan.unit.confirmDeleteUnit', { title: unit.title }),
      body: t('plan.unit.confirmDeleteUnitBody'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      closeLabel: t('common.close'),
      tone: 'danger',
    })
    if (!ok) return
    await deleteUnit.mutateAsync(unit.id)
    toast.success(t('plan.states.deletedToast'))
  }

  async function handleSubmitTopic(payload: TopicFormPayload) {
    if (!editingTopic) return
    if (editingTopic.topic) {
      await updateTopic.mutateAsync({
        id: editingTopic.topic.id,
        body: payload,
      })
      toast.success(t('plan.dialogs.topicDialog.updatedToast'))
    } else {
      await createTopic.mutateAsync({
        unitId: editingTopic.unitId,
        body: payload,
      })
      toast.success(t('plan.dialogs.topicDialog.createdToast'))
    }
    setTopicDialogOpen(false)
  }

  async function handleDeleteTopic(topic: SyllabusTopic) {
    const ok = await confirm({
      title: t('plan.topic.confirmDeleteTopic', { title: topic.title }),
      body: t('plan.topic.confirmDeleteTopicBody'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      closeLabel: t('common.close'),
      tone: 'danger',
    })
    if (!ok) return
    await deleteTopic.mutateAsync(topic.id)
    toast.success(t('plan.states.deletedToast'))
  }

  async function handleSubmitAssignment(payload: AssignmentFormPayload) {
    const body: Record<string, unknown> = {
      title: payload.title,
      type: payload.type,
      maxScore: payload.maxScore,
      topicId: payload.topicId,
      categoryId: payload.categoryId,
      dueAt: payload.dueAt,
      description: payload.description,
      isPublished: payload.isPublished,
    }
    if (editingAssignment) {
      await updateAssignment.mutateAsync({ id: editingAssignment.id, body })
      toast.success(t('plan.dialogs.assignmentDialog.updatedToast'))
    } else {
      await createAssignment.mutateAsync(body)
      toast.success(t('plan.dialogs.assignmentDialog.createdToast'))
    }
    setAssignmentDialogOpen(false)
  }

  async function handleDeleteAssignment(assignment: Assignment) {
    const ok = await confirm({
      title: t('plan.assignment.confirmDelete', { title: assignment.title }),
      body: t('plan.assignment.confirmDeleteBody'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      closeLabel: t('common.close'),
      tone: 'danger',
    })
    if (!ok) return
    await deleteAssignment.mutateAsync(assignment.id)
    toast.success(t('plan.states.deletedToast'))
  }

  function startGenerate(payload: GenerateAssignmentPayload) {
    lastGeneratePayload.current = payload
    setGenerateFailed(false)
    generate.enqueue(
      {
        type: payload.type,
        ...(payload.topicId ? { topicId: payload.topicId } : {}),
        ...(payload.prompt ? { prompt: payload.prompt } : {}),
      },
      {
        onError: () => setGenerateFailed(true),
      },
    )
  }

  const generating =
    generate.isPending ||
    generate.job?.status === 'queued' ||
    generate.job?.status === 'active'

  return (
    <PlanContent
      classroomId={classroomId}
      subject={classroomQuery.data?.subject}
      gradeLevel={classroomQuery.data?.gradeLevel}
      status={status}
      units={units}
      assignments={assignments}
      lessons={lessons}
      categories={categoriesQuery.data ?? []}
      typeFilter={typeFilter}
      onTypeFilterChange={setTypeFilter}
      highlightedTopicId={highlightedTopicId}
      hasMoreAssignments={Boolean(assignmentsQuery.hasNextPage)}
      loadingMoreAssignments={assignmentsQuery.isFetchingNextPage}
      onLoadMoreAssignments={() => void assignmentsQuery.fetchNextPage()}
      onRetry={() => {
        void syllabusQuery.refetch()
        void assignmentsQuery.refetch()
      }}
      onReorderUnits={(unitIds) => reorderUnits.mutate(unitIds)}
      onReorderTopics={(unitId, topicIds) =>
        reorderTopics.mutate({ unitId, topicIds })
      }
      unitDialogOpen={unitDialogOpen}
      editingUnit={editingUnit}
      savingUnit={createUnit.isPending || updateUnit.isPending}
      onOpenCreateUnit={() => {
        setEditingUnit(null)
        setUnitDialogOpen(true)
      }}
      onOpenEditUnit={(unit) => {
        setEditingUnit(unit)
        setUnitDialogOpen(true)
      }}
      onUnitDialogOpenChange={setUnitDialogOpen}
      onSubmitUnit={handleSubmitUnit}
      onDeleteUnit={(unit) => void handleDeleteUnit(unit)}
      topicDialogOpen={topicDialogOpen}
      editingTopic={editingTopic}
      savingTopic={createTopic.isPending || updateTopic.isPending}
      onOpenCreateTopic={(unitId) => {
        setEditingTopic({ unitId, topic: null })
        setTopicDialogOpen(true)
      }}
      onOpenEditTopic={(unitId, topic) => {
        setEditingTopic({ unitId, topic })
        setTopicDialogOpen(true)
      }}
      onTopicDialogOpenChange={setTopicDialogOpen}
      onSubmitTopic={handleSubmitTopic}
      onDeleteTopic={(topic) => void handleDeleteTopic(topic)}
      assignmentDialogOpen={assignmentDialogOpen}
      editingAssignment={editingAssignment}
      defaultAssignmentTopicId={defaultAssignmentTopicId}
      savingAssignment={createAssignment.isPending || updateAssignment.isPending}
      onOpenCreateAssignment={(topicId = null) => {
        setEditingAssignment(null)
        setDefaultAssignmentTopicId(topicId)
        setAssignmentDialogOpen(true)
      }}
      onOpenEditAssignment={(assignment) => {
        setEditingAssignment(assignment)
        setDefaultAssignmentTopicId(assignment.topicId)
        setAssignmentDialogOpen(true)
      }}
      onAssignmentDialogOpenChange={setAssignmentDialogOpen}
      onSubmitAssignment={handleSubmitAssignment}
      onDeleteAssignment={(assignment) => void handleDeleteAssignment(assignment)}
      onTogglePublished={(assignment, published) =>
        setPublished.mutate({ id: assignment.id, published })
      }
      generateDialogOpen={generateDialogOpen}
      generating={generating}
      generateProgress={generate.job?.progress ?? 0}
      generateFailed={generateFailed}
      onOpenGenerate={() => {
        setGenerateFailed(false)
        setGenerateDialogOpen(true)
      }}
      onGenerateDialogOpenChange={(open) => {
        if (!open) {
          setGenerateFailed(false)
          generate.reset()
        }
        setGenerateDialogOpen(open)
      }}
      onSubmitGenerate={(payload) => startGenerate(payload)}
      onRetryGenerate={() => {
        if (lastGeneratePayload.current) {
          generate.reset()
          startGenerate(lastGeneratePayload.current)
        }
      }}
    />
  )
}
