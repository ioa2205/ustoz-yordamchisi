'use client'

import '@/styles/desk-classes.css'
import '@/styles/desk-support.css'
import { useState } from 'react'
import type { Intervention, InterventionStatus } from '@app/types'
import { toast } from '@app/ui'
import { PREVIEW_CLASSROOMS } from '@/surfaces/classes/fixtures'
import { ClassFrameChrome } from '@/surfaces/classes/frame/ClassFrameChrome'
import {
  PREVIEW_INTERVENTIONS,
  PREVIEW_RISK_SCORES,
  PREVIEW_SUPPORT_STUDENTS,
  type SupportPreviewState,
} from '@/surfaces/support/fixtures'
import { SupportContent } from '@/surfaces/support/SupportContent'
import type { CreatePlanPayload } from '@/surfaces/support/parts/CreatePlanDialog'

export function SupportPreview({ state }: { state: SupportPreviewState }) {
  const classroom = PREVIEW_CLASSROOMS[0]!
  const [interventions, setInterventions] = useState<Intervention[]>(() =>
    state === 'empty' ? [] : PREVIEW_INTERVENTIONS,
  )
  const [showCancelled, setShowCancelled] = useState(false)
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  function onMovePlan(planId: string, status: InterventionStatus) {
    setInterventions((prev) =>
      prev.map((item) => (item.id === planId ? { ...item, status } : item)),
    )
    toast.success('Plan updated (preview)')
  }

  function onAddNote(planId: string, body: string) {
    setInterventions((prev) =>
      prev.map((item) =>
        item.id === planId
          ? {
              ...item,
              notes: [
                ...(item.notes ?? []),
                {
                  id: `in-${Date.now()}`,
                  body,
                  authorId: 'teacher-1',
                  createdAt: '2026-11-24T09:30:00.000Z',
                },
              ],
            }
          : item,
      ),
    )
    toast.success('Note added (preview)')
  }

  function onDeletePlan(plan: Intervention) {
    setInterventions((prev) => prev.filter((item) => item.id !== plan.id))
    if (selectedPlanId === plan.id) setSelectedPlanId(null)
    toast.success('Plan deleted (preview)')
  }

  function onCreatePlan(payload: CreatePlanPayload) {
    const student = PREVIEW_SUPPORT_STUDENTS.find((s) => s.id === payload.studentId)
    setInterventions((prev) => [
      {
        id: `int-${Date.now()}`,
        classroomId: classroom.id,
        studentId: payload.studentId,
        studentName: student?.fullName ?? 'Student',
        type: payload.type,
        status: 'PLANNED',
        title: payload.title,
        description: payload.description,
        aiRationale: null,
        effectivenessRating: null,
        startedAt: null,
        completedAt: null,
        createdAt: '2026-11-24T09:30:00.000Z',
        updatedAt: '2026-11-24T09:30:00.000Z',
        notes: [],
      },
      ...prev,
    ])
    setCreateOpen(false)
    toast.success('Support plan created (preview)')
  }

  return (
    <ClassFrameChrome
      classroomId={classroom.id}
      classroom={classroom}
      studentCount={classroom.studentCount ?? 28}
      classes={PREVIEW_CLASSROOMS}
      pathname={`/app/classes/${classroom.id}/support`}
      todayKey="2026-11-24"
      status="ready"
      onRetry={() => {}}
      onEdit={() => toast.info('Edit class (preview)')}
      onArchiveToggle={() => toast.info('Archive toggled (preview)')}
      onDelete={() => toast.info('Delete requested (preview)')}
    >
      <SupportContent
        classroomId={classroom.id}
        status="ready"
        interventions={interventions}
        riskScores={state === 'empty' ? [] : PREVIEW_RISK_SCORES}
        students={PREVIEW_SUPPORT_STUDENTS}
        showCancelled={showCancelled}
        onShowCancelledChange={setShowCancelled}
        selectedPlanId={selectedPlanId}
        onSelectPlan={setSelectedPlanId}
        isPhone={false}
        recomputingRisk={false}
        onRecomputeRisk={() => toast.info('Risk signals refreshed (preview)')}
        suggestingStudentId={null}
        suggestBusy={false}
        suggestFailed={false}
        onSuggestFor={(_id, name) =>
          toast.success(`Suggestion ready for ${name} (preview)`)
        }
        onRetrySuggest={() => {}}
        onMovePlan={onMovePlan}
        addingNote={false}
        onAddNote={onAddNote}
        onDeletePlan={onDeletePlan}
        createOpen={createOpen}
        onCreateOpenChange={setCreateOpen}
        creatingPlan={false}
        onCreatePlan={onCreatePlan}
        onRetry={() => {}}
      />
    </ClassFrameChrome>
  )
}
