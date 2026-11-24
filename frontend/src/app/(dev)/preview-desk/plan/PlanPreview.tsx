'use client'

import '@/styles/desk-classes.css'
import '@/styles/desk-plan.css'
import { useState } from 'react'
import type { Assignment, SyllabusTopic, SyllabusUnit } from '@app/types'
import { toast } from '@app/ui'
import { PREVIEW_CLASSROOMS } from '@/surfaces/classes/fixtures'
import { ClassFrameChrome } from '@/surfaces/classes/frame/ClassFrameChrome'
import {
  PREVIEW_PLAN_ASSIGNMENTS,
  PREVIEW_PLAN_CATEGORIES,
  PREVIEW_PLAN_LESSONS,
  PREVIEW_UNITS,
  type PlanPreviewState,
} from '@/surfaces/plan/fixtures'
import { PlanContent } from '@/surfaces/plan/PlanContent'
import type {
  AssignmentFormPayload,
  GenerateAssignmentPayload,
} from '@/surfaces/plan/parts/AssignmentDialog'
import type { TopicFormPayload } from '@/surfaces/plan/parts/TopicDialog'
import type { UnitFormPayload } from '@/surfaces/plan/parts/UnitDialog'

export function PlanPreview({ state }: { state: PlanPreviewState }) {
  const classroom = PREVIEW_CLASSROOMS[0]!
  const [units, setUnits] = useState<SyllabusUnit[]>(() =>
    state === 'empty' ? [] : PREVIEW_UNITS,
  )
  const [assignments, setAssignments] = useState<Assignment[]>(() =>
    state === 'empty' ? [] : PREVIEW_PLAN_ASSIGNMENTS,
  )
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
  const [defaultTopicId, setDefaultTopicId] = useState<string | null>(null)
  const [generateDialogOpen, setGenerateDialogOpen] = useState(false)

  const filteredAssignments = typeFilter
    ? assignments.filter((a) => a.type === typeFilter)
    : assignments

  function onReorderUnits(unitIds: string[]) {
    const map = new Map(units.map((u) => [u.id, u]))
    setUnits(
      unitIds
        .map((id, order) => {
          const item = map.get(id)
          return item ? { ...item, order } : undefined
        })
        .filter((u): u is SyllabusUnit => Boolean(u)),
    )
  }

  function onReorderTopics(unitId: string, topicIds: string[]) {
    setUnits((prev) =>
      prev.map((u) => {
        if (u.id !== unitId) return u
        const map = new Map(u.topics.map((t) => [t.id, t]))
        return {
          ...u,
          topics: topicIds
            .map((id, order) => {
              const item = map.get(id)
              return item ? { ...item, order } : undefined
            })
            .filter((t): t is SyllabusTopic => Boolean(t)),
        }
      }),
    )
  }

  function onSubmitUnit(payload: UnitFormPayload) {
    if (editingUnit) {
      setUnits((prev) =>
        prev.map((u) =>
          u.id === editingUnit.id
            ? { ...u, title: payload.title, description: payload.description }
            : u,
        ),
      )
    } else {
      setUnits((prev) => [
        ...prev,
        {
          id: `unit-${Date.now()}`,
          classroomId: classroom.id,
          title: payload.title,
          description: payload.description,
          order: prev.length,
          topics: [],
        },
      ])
    }
    setUnitDialogOpen(false)
  }

  function onSubmitTopic(payload: TopicFormPayload) {
    if (!editingTopic) return
    setUnits((prev) =>
      prev.map((u) => {
        if (u.id !== editingTopic.unitId) return u
        if (editingTopic.topic) {
          return {
            ...u,
            topics: u.topics.map((t) =>
              t.id === editingTopic.topic!.id
                ? { ...t, title: payload.title, description: payload.description }
                : t,
            ),
          }
        }
        return {
          ...u,
          topics: [
            ...u.topics,
            {
              id: `topic-${Date.now()}`,
              unitId: u.id,
              title: payload.title,
              description: payload.description,
              order: u.topics.length,
            },
          ],
        }
      }),
    )
    setTopicDialogOpen(false)
  }

  function onSubmitAssignment(payload: AssignmentFormPayload) {
    if (editingAssignment) {
      setAssignments((prev) =>
        prev.map((a) =>
          a.id === editingAssignment.id
            ? { ...a, ...payload }
            : a,
        ),
      )
    } else {
      setAssignments((prev) => [
        ...prev,
        {
          id: `asg-${Date.now()}`,
          classroomId: classroom.id,
          topicId: payload.topicId,
          categoryId: payload.categoryId,
          title: payload.title,
          description: payload.description,
          type: payload.type,
          maxScore: payload.maxScore,
          assignedAt: '2026-11-24T09:00:00.000Z',
          dueAt: payload.dueAt,
          isPublished: payload.isPublished,
          standardIds: [],
          createdAt: '2026-11-24T09:00:00.000Z',
          updatedAt: '2026-11-24T09:00:00.000Z',
        },
      ])
    }
    setAssignmentDialogOpen(false)
  }

  function onSubmitGenerate(payload: GenerateAssignmentPayload) {
    setAssignments((prev) => [
      ...prev,
      {
        id: `asg-gen-${Date.now()}`,
        classroomId: classroom.id,
        topicId: payload.topicId,
        categoryId: null,
        title: `AI suggested ${classroom.subject} assignment`,
        description: payload.prompt ?? 'Generated assignment draft.',
        type: payload.type,
        maxScore: 100,
        assignedAt: '2026-11-24T09:00:00.000Z',
        dueAt: null,
        isPublished: false,
        standardIds: [],
        createdAt: '2026-11-24T09:00:00.000Z',
        updatedAt: '2026-11-24T09:00:00.000Z',
      },
    ])
    setGenerateDialogOpen(false)
    toast.success('Assignment generated (preview)')
  }

  return (
    <ClassFrameChrome
      classroomId={classroom.id}
      classroom={classroom}
      studentCount={classroom.studentCount ?? 28}
      classes={PREVIEW_CLASSROOMS}
      pathname={`/app/classes/${classroom.id}/plan`}
      todayKey="2026-11-24"
      status="ready"
      onRetry={() => {}}
      onEdit={() => toast.info('Edit class (preview)')}
      onArchiveToggle={() => toast.info('Archive toggled (preview)')}
      onDelete={() => toast.info('Delete requested (preview)')}
    >
      <PlanContent
        classroomId={classroom.id}
        subject={classroom.subject}
        gradeLevel={classroom.gradeLevel}
        status="ready"
        units={units}
        assignments={filteredAssignments}
        lessons={state === 'empty' ? [] : PREVIEW_PLAN_LESSONS}
        categories={PREVIEW_PLAN_CATEGORIES}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        highlightedTopicId={state === 'default' ? 'topic-1' : null}
        hasMoreAssignments={false}
        loadingMoreAssignments={false}
        onLoadMoreAssignments={() => {}}
        onRetry={() => {}}
        onReorderUnits={onReorderUnits}
        onReorderTopics={onReorderTopics}
        unitDialogOpen={unitDialogOpen}
        editingUnit={editingUnit}
        savingUnit={false}
        onOpenCreateUnit={() => {
          setEditingUnit(null)
          setUnitDialogOpen(true)
        }}
        onOpenEditUnit={(u) => {
          setEditingUnit(u)
          setUnitDialogOpen(true)
        }}
        onUnitDialogOpenChange={setUnitDialogOpen}
        onSubmitUnit={onSubmitUnit}
        onDeleteUnit={(u) => setUnits((prev) => prev.filter((item) => item.id !== u.id))}
        topicDialogOpen={topicDialogOpen}
        editingTopic={editingTopic}
        savingTopic={false}
        onOpenCreateTopic={(unitId) => {
          setEditingTopic({ unitId, topic: null })
          setTopicDialogOpen(true)
        }}
        onOpenEditTopic={(unitId, topic) => {
          setEditingTopic({ unitId, topic })
          setTopicDialogOpen(true)
        }}
        onTopicDialogOpenChange={setTopicDialogOpen}
        onSubmitTopic={onSubmitTopic}
        onDeleteTopic={(topic) =>
          setUnits((prev) =>
            prev.map((u) => ({
              ...u,
              topics: u.topics.filter((t) => t.id !== topic.id),
            })),
          )
        }
        assignmentDialogOpen={assignmentDialogOpen}
        editingAssignment={editingAssignment}
        defaultAssignmentTopicId={defaultTopicId}
        savingAssignment={false}
        onOpenCreateAssignment={(topicId = null) => {
          setEditingAssignment(null)
          setDefaultTopicId(topicId)
          setAssignmentDialogOpen(true)
        }}
        onOpenEditAssignment={(a) => {
          setEditingAssignment(a)
          setDefaultTopicId(a.topicId)
          setAssignmentDialogOpen(true)
        }}
        onAssignmentDialogOpenChange={setAssignmentDialogOpen}
        onSubmitAssignment={onSubmitAssignment}
        onDeleteAssignment={(a) =>
          setAssignments((prev) => prev.filter((item) => item.id !== a.id))
        }
        onTogglePublished={(a, published) =>
          setAssignments((prev) =>
            prev.map((item) =>
              item.id === a.id ? { ...item, isPublished: published } : item,
            ),
          )
        }
        generateDialogOpen={generateDialogOpen}
        generating={false}
        generateProgress={0}
        generateFailed={false}
        onOpenGenerate={() => setGenerateDialogOpen(true)}
        onGenerateDialogOpenChange={setGenerateDialogOpen}
        onSubmitGenerate={onSubmitGenerate}
        onRetryGenerate={() => {}}
      />
    </ClassFrameChrome>
  )
}
