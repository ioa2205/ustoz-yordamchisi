'use client'

import '@/styles/desk-support.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { Intervention, InterventionStatus, Student } from '@app/types'
import { toast } from '@app/ui'
import { useConfirm } from '@/components/desk'
import type { WidgetStatus } from '@/components/dashboard/model'
import { getFromCacheList } from '@/features/_shared/format'
import { riskDigestQuery } from '@/features/classrooms/class-pulse'
import {
  useAddInterventionNote,
  useCreateIntervention,
  useDeleteIntervention,
  useInterventions,
  useMoveIntervention,
  useRecomputeRisk,
} from '@/features/interventions/hooks'
import { useStudents, useSuggestInterventions } from '@/features/students/hooks'
import { routes } from '@/lib/routes'
import { SupportContent } from './SupportContent'
import type { CreatePlanPayload } from './parts/CreatePlanDialog'

export function SupportView({
  classroomId,
  initialPlanId,
}: {
  classroomId: string
  initialPlanId?: string | undefined
}) {
  const t = useTranslations('app')
  const router = useRouter()
  const searchParams = useSearchParams()
  const confirm = useConfirm()

  const selectedPlanId = searchParams.get('plan') ?? initialPlanId ?? null

  const [showCancelled, setShowCancelled] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [isPhone, setIsPhone] = useState(false)
  const [suggestingFor, setSuggestingFor] = useState<{
    id: string
    name: string
  } | null>(null)
  const [suggestFailed, setSuggestFailed] = useState(false)
  const lastSuggestTarget = useRef<{ id: string; name: string } | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 759px)')
    const apply = () => setIsPhone(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  const query = useInterventions(classroomId)
  const risk = useQuery(riskDigestQuery(classroomId))
  const studentsQuery = useStudents(createOpen ? classroomId : '')

  const moveMutation = useMoveIntervention(classroomId)
  const addNoteMutation = useAddInterventionNote(classroomId)
  const createMutation = useCreateIntervention(classroomId)
  const deleteMutation = useDeleteIntervention(classroomId)
  const recompute = useRecomputeRisk(classroomId)
  const suggest = useSuggestInterventions()

  const students = useMemo(
    () => getFromCacheList<Student>(studentsQuery.data?.pages),
    [studentsQuery.data],
  )

  useEffect(() => {
    const status = recompute.job?.status
    if (status === 'completed') {
      toast.success(t('support.toolbar.recomputeDoneToast'))
      recompute.refresh()
      recompute.reset()
    } else if (status === 'failed') {
      toast.error(t('support.toolbar.recomputeFailedToast'))
      recompute.reset()
    }
  }, [recompute.job?.status, recompute, t])

  useEffect(() => {
    const status = suggest.job?.status
    if (status === 'completed') {
      if (suggestingFor) {
        toast.success(
          t('support.withoutPlan.suggestDoneToast', { name: suggestingFor.name }),
        )
      }
      setSuggestFailed(false)
      setSuggestingFor(null)
      suggest.reset()
    } else if (status === 'failed') {
      setSuggestFailed(true)
      setSuggestingFor(null)
      suggest.reset()
    }
  }, [suggest.job?.status, suggest, suggestingFor, t])

  function handleSelectPlan(planId: string | null) {
    router.replace(
      routes.classSupport(classroomId, planId ? { plan: planId } : undefined),
      { scroll: false },
    )
  }

  function handleMovePlan(planId: string, status: InterventionStatus) {
    moveMutation.mutate(
      { id: planId, status },
      {
        onSuccess: () => toast.success(t('support.panel.movedToast')),
      },
    )
  }

  async function handleAddNote(planId: string, body: string) {
    await addNoteMutation.mutateAsync({ id: planId, body })
    toast.success(t('support.panel.noteAddedToast'))
  }

  async function handleDeletePlan(plan: Intervention) {
    const ok = await confirm({
      title: t('support.panel.deleteConfirmTitle', { title: plan.title }),
      body: t('support.panel.deleteConfirmBody'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      closeLabel: t('common.close'),
      tone: 'danger',
    })
    if (!ok) return
    await deleteMutation.mutateAsync(plan.id)
    if (selectedPlanId === plan.id) {
      handleSelectPlan(null)
    }
    toast.success(t('support.panel.deletedToast'))
  }

  async function handleCreatePlan(payload: CreatePlanPayload) {
    await createMutation.mutateAsync({
      studentId: payload.studentId,
      type: payload.type,
      title: payload.title,
      ...(payload.description ? { description: payload.description } : {}),
      status: 'PLANNED',
    })
    setCreateOpen(false)
    toast.success(t('support.createDialog.createdToast'))
  }

  function startSuggest(studentId: string, name: string) {
    lastSuggestTarget.current = { id: studentId, name }
    setSuggestFailed(false)
    setSuggestingFor({ id: studentId, name })
    suggest.suggest(studentId, {
      onError: () => {
        setSuggestFailed(true)
        setSuggestingFor(null)
      },
    })
  }

  const status: WidgetStatus = query.isError
    ? 'error'
    : query.isLoading
      ? 'loading'
      : 'ready'

  const recomputingRisk =
    recompute.isPending ||
    recompute.job?.status === 'queued' ||
    recompute.job?.status === 'active'

  const suggestBusy =
    suggest.isPending ||
    suggest.job?.status === 'queued' ||
    suggest.job?.status === 'active'

  return (
    <SupportContent
      classroomId={classroomId}
      status={status}
      interventions={query.data ?? []}
      riskScores={risk.data?.items ?? []}
      students={students}
      showCancelled={showCancelled}
      onShowCancelledChange={setShowCancelled}
      selectedPlanId={selectedPlanId}
      onSelectPlan={handleSelectPlan}
      isPhone={isPhone}
      recomputingRisk={recomputingRisk}
      onRecomputeRisk={() => recompute.recompute()}
      suggestingStudentId={suggestingFor?.id ?? null}
      suggestBusy={suggestBusy}
      suggestFailed={suggestFailed}
      onSuggestFor={startSuggest}
      onRetrySuggest={() => {
        if (lastSuggestTarget.current) {
          startSuggest(lastSuggestTarget.current.id, lastSuggestTarget.current.name)
        }
      }}
      onMovePlan={handleMovePlan}
      addingNote={addNoteMutation.isPending}
      onAddNote={handleAddNote}
      onDeletePlan={(plan) => void handleDeletePlan(plan)}
      createOpen={createOpen}
      onCreateOpenChange={setCreateOpen}
      creatingPlan={createMutation.isPending}
      onCreatePlan={handleCreatePlan}
      onRetry={() => void query.refetch()}
    />
  )
}
