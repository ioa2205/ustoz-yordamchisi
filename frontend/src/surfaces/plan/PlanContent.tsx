'use client'

import { useMemo } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { assignmentTypes } from '@app/zod-schemas/academic'
import type {
  Assignment,
  GradeCategory,
  SyllabusTopic,
  SyllabusUnit,
} from '@app/types'
import {
  Button,
  Card,
  CardHead,
  Empty,
  LoadingRows,
  Problem,
  Select,
} from '@/components/desk'
import type { WidgetStatus } from '@/components/dashboard/model'
import {
  groupAssignmentsByTopic,
  groupLessonsByTopic,
  moveItemInIds,
  type PlanLessonLink,
} from './plan-model'
import { AssignmentRow } from './parts/AssignmentRow'
import {
  AssignmentDialog,
  GenerateAssignmentDialog,
  type AssignmentFormPayload,
  type GenerateAssignmentPayload,
} from './parts/AssignmentDialog'
import { TopicDialog, type TopicFormPayload } from './parts/TopicDialog'
import { UnitCard } from './parts/UnitCard'
import { UnitDialog, type UnitFormPayload } from './parts/UnitDialog'

function PlanEmptyIllustration() {
  return (
    <svg
      width="84"
      height="60"
      viewBox="0 0 84 60"
      fill="none"
      aria-hidden="true"
    >
      <rect x="6" y="6" width="72" height="22" rx="7" fill="var(--yd-paper)" />
      <rect x="14" y="13" width="12" height="8" rx="4" fill="var(--yd-fill-2)" />
      <rect x="31" y="14" width="32" height="6" rx="3" fill="var(--yd-ink-3)" opacity="0.4" />
      <rect x="6" y="34" width="72" height="20" rx="7" fill="var(--yd-paper)" />
      <rect x="14" y="41" width="12" height="6" rx="3" fill="var(--yd-sky-wash)" />
      <rect x="31" y="41" width="26" height="6" rx="3" fill="var(--yd-ink-3)" opacity="0.3" />
    </svg>
  )
}

export interface PlanContentProps {
  classroomId: string
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  status: WidgetStatus
  units: SyllabusUnit[]
  assignments: Assignment[]
  lessons: PlanLessonLink[]
  categories: GradeCategory[]
  typeFilter: string
  onTypeFilterChange: (value: string) => void
  highlightedTopicId?: string | null | undefined
  hasMoreAssignments: boolean
  loadingMoreAssignments: boolean
  onLoadMoreAssignments: () => void
  onRetry: () => void

  onReorderUnits: (unitIds: string[]) => void
  onReorderTopics: (unitId: string, topicIds: string[]) => void

  unitDialogOpen: boolean
  editingUnit: SyllabusUnit | null
  savingUnit: boolean
  onOpenCreateUnit: () => void
  onOpenEditUnit: (unit: SyllabusUnit) => void
  onUnitDialogOpenChange: (open: boolean) => void
  onSubmitUnit: (payload: UnitFormPayload) => Promise<void> | void
  onDeleteUnit: (unit: SyllabusUnit) => void

  topicDialogOpen: boolean
  editingTopic: { unitId: string; topic: SyllabusTopic | null } | null
  savingTopic: boolean
  onOpenCreateTopic: (unitId: string) => void
  onOpenEditTopic: (unitId: string, topic: SyllabusTopic) => void
  onTopicDialogOpenChange: (open: boolean) => void
  onSubmitTopic: (payload: TopicFormPayload) => Promise<void> | void
  onDeleteTopic: (topic: SyllabusTopic) => void

  assignmentDialogOpen: boolean
  editingAssignment: Assignment | null
  defaultAssignmentTopicId: string | null
  savingAssignment: boolean
  onOpenCreateAssignment: (topicId?: string | null) => void
  onOpenEditAssignment: (assignment: Assignment) => void
  onAssignmentDialogOpenChange: (open: boolean) => void
  onSubmitAssignment: (payload: AssignmentFormPayload) => Promise<void> | void
  onDeleteAssignment: (assignment: Assignment) => void
  onTogglePublished: (assignment: Assignment, published: boolean) => void

  generateDialogOpen: boolean
  generating: boolean
  generateProgress: number
  generateFailed: boolean
  onOpenGenerate: () => void
  onGenerateDialogOpenChange: (open: boolean) => void
  onSubmitGenerate: (payload: GenerateAssignmentPayload) => Promise<void> | void
  onRetryGenerate: () => void
}

export function PlanContent({
  classroomId,
  subject,
  gradeLevel,
  status,
  units,
  assignments,
  lessons,
  categories,
  typeFilter,
  onTypeFilterChange,
  highlightedTopicId,
  hasMoreAssignments,
  loadingMoreAssignments,
  onLoadMoreAssignments,
  onRetry,
  onReorderUnits,
  onReorderTopics,
  unitDialogOpen,
  editingUnit,
  savingUnit,
  onOpenCreateUnit,
  onOpenEditUnit,
  onUnitDialogOpenChange,
  onSubmitUnit,
  onDeleteUnit,
  topicDialogOpen,
  editingTopic,
  savingTopic,
  onOpenCreateTopic,
  onOpenEditTopic,
  onTopicDialogOpenChange,
  onSubmitTopic,
  onDeleteTopic,
  assignmentDialogOpen,
  editingAssignment,
  defaultAssignmentTopicId,
  savingAssignment,
  onOpenCreateAssignment,
  onOpenEditAssignment,
  onAssignmentDialogOpenChange,
  onSubmitAssignment,
  onDeleteAssignment,
  onTogglePublished,
  generateDialogOpen,
  generating,
  generateProgress,
  generateFailed,
  onOpenGenerate,
  onGenerateDialogOpenChange,
  onSubmitGenerate,
  onRetryGenerate,
}: PlanContentProps) {
  const t = useTranslations('app')

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const { byTopic, unlinked } = useMemo(
    () => groupAssignmentsByTopic(units, assignments),
    [units, assignments],
  )
  const lessonsByTopic = useMemo(() => groupLessonsByTopic(lessons), [lessons])

  const unitIds = useMemo(() => units.map((unit) => unit.id), [units])

  function handleUnitDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const fromIndex = unitIds.indexOf(String(active.id))
    const toIndex = unitIds.indexOf(String(over.id))
    if (fromIndex < 0 || toIndex < 0) return
    onReorderUnits(arrayMove(unitIds, fromIndex, toIndex))
  }

  function handleMoveUnit(unitId: string, delta: -1 | 1) {
    const index = unitIds.indexOf(unitId)
    const next = moveItemInIds(unitIds, index, delta)
    if (next) onReorderUnits(next)
  }

  let body
  if (status === 'loading') {
    body = (
      <Card>
        <LoadingRows rows={5} label={t('common.loading')} />
      </Card>
    )
  } else if (status === 'error') {
    body = (
      <Card>
        <Problem
          title={t('plan.states.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      </Card>
    )
  } else if (units.length === 0 && unlinked.length === 0) {
    body = (
      <Card>
        <Empty
          mark={<PlanEmptyIllustration />}
          title={t('plan.states.emptyTitle')}
          body={t('plan.states.emptyBody')}
          action={
            <Button
              tone="primary"
              icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
              onClick={onOpenCreateUnit}
            >
              {t('plan.toolbar.addUnit')}
            </Button>
          }
        />
      </Card>
    )
  } else {
    body = (
      <>
        {units.length > 0 ? (
          <DndContext
            id="yd-plan-units-dnd"
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleUnitDragEnd}
          >
            <SortableContext items={unitIds} strategy={verticalListSortingStrategy}>
              <div className="yd-plan-units">
                {units.map((unit, index) => (
                  <UnitCard
                    key={unit.id}
                    classroomId={classroomId}
                    subject={subject}
                    gradeLevel={gradeLevel}
                    unit={unit}
                    number={index + 1}
                    canMoveUp={index > 0}
                    canMoveDown={index < units.length - 1}
                    highlightedTopicId={highlightedTopicId}
                    assignmentsByTopic={byTopic}
                    lessonsByTopic={lessonsByTopic}
                    onEditUnit={onOpenEditUnit}
                    onDeleteUnit={onDeleteUnit}
                    onMoveUnit={handleMoveUnit}
                    onAddTopic={onOpenCreateTopic}
                    onEditTopic={onOpenEditTopic}
                    onDeleteTopic={onDeleteTopic}
                    onReorderTopics={onReorderTopics}
                    onAddAssignment={(topicId) => onOpenCreateAssignment(topicId)}
                    onEditAssignment={onOpenEditAssignment}
                    onDeleteAssignment={onDeleteAssignment}
                    onTogglePublished={onTogglePublished}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        ) : null}

        {unlinked.length > 0 || units.length === 0 ? (
          <Card as="section" className="yd-other-work" aria-labelledby="plan-other-work">
            <CardHead
              titleId="plan-other-work"
              title={t('plan.assignment.otherWorkTitle')}
              sub={t('plan.assignment.otherWorkSub')}
              actions={
                <Button
                  tone="quiet"
                  size="sm"
                  icon={<Plus size={15} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => onOpenCreateAssignment(null)}
                >
                  {t('plan.toolbar.addAssignment')}
                </Button>
              }
            />
            {unlinked.length === 0 ? (
              <p className="yd-hint">{t('plan.assignment.otherWorkEmpty')}</p>
            ) : (
              <ul className="yd-asg-list">
                {unlinked.map((assignment) => (
                  <AssignmentRow
                    key={assignment.id}
                    assignment={assignment}
                    onEdit={onOpenEditAssignment}
                    onDelete={onDeleteAssignment}
                    onTogglePublished={onTogglePublished}
                  />
                ))}
              </ul>
            )}
            {hasMoreAssignments ? (
              <div className="yd-plan-loadmore">
                <Button
                  tone="quiet"
                  size="sm"
                  loading={loadingMoreAssignments}
                  onClick={onLoadMoreAssignments}
                >
                  {t('plan.assignment.loadMore')}
                </Button>
              </div>
            ) : null}
          </Card>
        ) : hasMoreAssignments ? (
          <div className="yd-plan-loadmore">
            <Button
              tone="quiet"
              size="sm"
              loading={loadingMoreAssignments}
              onClick={onLoadMoreAssignments}
            >
              {t('plan.assignment.loadMore')}
            </Button>
          </div>
        ) : null}
      </>
    )
  }

  return (
    <div className="yd-plan">
      <div className="yd-plan-toolbar">
        <div className="yd-plan-controls">
          <Button
            tone="quiet"
            icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onOpenCreateUnit}
          >
            {t('plan.toolbar.addUnit')}
          </Button>
          <Select
            className="yd-plan-filter"
            aria-label={t('plan.toolbar.filterType')}
            value={typeFilter}
            onChange={(event) => onTypeFilterChange(event.target.value)}
          >
            <option value="">{t('plan.toolbar.allTypes')}</option>
            {assignmentTypes.map((value) => (
              <option key={value} value={value}>
                {t(`plan.assignment.types.${value}`)}
              </option>
            ))}
          </Select>
        </div>

        <div className="yd-plan-actions">
          <Button
            tone="quiet"
            icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => onOpenCreateAssignment(null)}
          >
            {t('plan.toolbar.addAssignment')}
          </Button>
          <Button tone="assist" onClick={onOpenGenerate}>
            {t('plan.toolbar.generateAssignment')}
          </Button>
        </div>
      </div>

      <div aria-busy={status === 'loading' || undefined}>{body}</div>

      <UnitDialog
        open={unitDialogOpen}
        onOpenChange={onUnitDialogOpenChange}
        unit={editingUnit}
        saving={savingUnit}
        onSubmit={onSubmitUnit}
      />

      <TopicDialog
        open={topicDialogOpen}
        onOpenChange={onTopicDialogOpenChange}
        topic={editingTopic?.topic ?? null}
        saving={savingTopic}
        onSubmit={onSubmitTopic}
      />

      <AssignmentDialog
        open={assignmentDialogOpen}
        onOpenChange={onAssignmentDialogOpenChange}
        assignment={editingAssignment}
        defaultTopicId={defaultAssignmentTopicId}
        units={units}
        categories={categories}
        saving={savingAssignment}
        onSubmit={onSubmitAssignment}
      />

      <GenerateAssignmentDialog
        open={generateDialogOpen}
        onOpenChange={onGenerateDialogOpenChange}
        units={units}
        working={generating}
        progress={generateProgress}
        failed={generateFailed}
        onRetry={onRetryGenerate}
        onSubmit={onSubmitGenerate}
      />
    </div>
  )
}
