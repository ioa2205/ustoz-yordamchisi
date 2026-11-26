'use client'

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
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Assignment, SyllabusTopic, SyllabusUnit } from '@app/types'
import {
  Button,
  Chip,
  IconButton,
  Menu,
  MenuGap,
  MenuItem,
} from '@/components/desk'
import { moveItemInIds, type PlanLessonLink } from '../plan-model'
import { TopicRow } from './TopicRow'

export interface UnitCardProps {
  classroomId: string
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  unit: SyllabusUnit
  number: number
  canMoveUp: boolean
  canMoveDown: boolean
  highlightedTopicId?: string | null | undefined
  assignmentsByTopic: Map<string, Assignment[]>
  lessonsByTopic: Map<string, PlanLessonLink[]>
  onEditUnit: (unit: SyllabusUnit) => void
  onDeleteUnit: (unit: SyllabusUnit) => void
  onMoveUnit: (unitId: string, delta: -1 | 1) => void
  onAddTopic: (unitId: string) => void
  onEditTopic: (unitId: string, topic: SyllabusTopic) => void
  onDeleteTopic: (topic: SyllabusTopic) => void
  onReorderTopics: (unitId: string, topicIds: string[]) => void
  onAddAssignment: (topicId: string) => void
  onEditAssignment: (assignment: Assignment) => void
  onDeleteAssignment: (assignment: Assignment) => void
  onTogglePublished: (assignment: Assignment, published: boolean) => void
}

export function UnitCard({
  classroomId,
  subject,
  gradeLevel,
  unit,
  number,
  canMoveUp,
  canMoveDown,
  highlightedTopicId,
  assignmentsByTopic,
  lessonsByTopic,
  onEditUnit,
  onDeleteUnit,
  onMoveUnit,
  onAddTopic,
  onEditTopic,
  onDeleteTopic,
  onReorderTopics,
  onAddAssignment,
  onEditAssignment,
  onDeleteAssignment,
  onTogglePublished,
}: UnitCardProps) {
  const t = useTranslations('app')
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: unit.id, transition: { duration: 200, easing: 'var(--yd-ease)' } })

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const topicIds = unit.topics.map((item) => item.id)

  function handleTopicDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const fromIndex = topicIds.indexOf(String(active.id))
    const toIndex = topicIds.indexOf(String(over.id))
    if (fromIndex < 0 || toIndex < 0) return
    onReorderTopics(unit.id, arrayMove(topicIds, fromIndex, toIndex))
  }

  function handleMoveTopic(topicId: string, delta: -1 | 1) {
    const index = topicIds.indexOf(topicId)
    const next = moveItemInIds(topicIds, index, delta)
    if (next) onReorderTopics(unit.id, next)
  }

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="yd-card yd-unit-card"
      data-dragging={isDragging ? '' : undefined}
      aria-label={unit.title}
    >
      <div className="yd-unit-head">
        <button
          type="button"
          className="yd-drag-handle"
          aria-label={t('plan.unit.dragUnit', { title: unit.title })}
          {...attributes}
          {...listeners}
        >
          <GripVertical size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <span className="yd-unit-num" aria-label={t('plan.unit.unitNumber', { number })}>
          {number}
        </span>

        <div className="yd-unit-ident">
          <div className="yd-unit-title-row">
            <h2 className="yd-unit-title">{unit.title}</h2>
            <Chip tone="neutral">
              {t('plan.unit.topicsCount', { count: unit.topics.length })}
            </Chip>
          </div>
          {unit.description ? <p className="yd-unit-desc">{unit.description}</p> : null}
        </div>

        <div className="yd-unit-head-end">
          <Menu
            trigger={
              <IconButton
                tone="ghost"
                size="sm"
                label={t('plan.unit.more', { title: unit.title })}
                icon={<MoreHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />}
              />
            }
          >
            <MenuItem
              icon={<Plus size={15} strokeWidth={1.75} aria-hidden="true" />}
              onSelect={() => onAddTopic(unit.id)}
            >
              {t('plan.unit.addTopic')}
            </MenuItem>
            <MenuItem
              icon={<Pencil size={15} strokeWidth={1.75} aria-hidden="true" />}
              onSelect={() => onEditUnit(unit)}
            >
              {t('plan.unit.editUnit')}
            </MenuItem>
            {canMoveUp ? (
              <MenuItem
                icon={<ArrowUp size={15} strokeWidth={1.75} aria-hidden="true" />}
                onSelect={() => onMoveUnit(unit.id, -1)}
              >
                {t('plan.unit.moveUp')}
              </MenuItem>
            ) : null}
            {canMoveDown ? (
              <MenuItem
                icon={<ArrowDown size={15} strokeWidth={1.75} aria-hidden="true" />}
                onSelect={() => onMoveUnit(unit.id, 1)}
              >
                {t('plan.unit.moveDown')}
              </MenuItem>
            ) : null}
            <MenuGap />
            <MenuItem
              tone="danger"
              icon={<Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />}
              onSelect={() => onDeleteUnit(unit)}
            >
              {t('plan.unit.deleteUnit')}
            </MenuItem>
          </Menu>
        </div>
      </div>

      {unit.topics.length === 0 ? (
        <p className="yd-hint">{t('plan.unit.noTopics')}</p>
      ) : (
        <DndContext
          id={`yd-plan-topics-${unit.id}`}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleTopicDragEnd}
        >
          <SortableContext items={topicIds} strategy={verticalListSortingStrategy}>
            <ol className="yd-topic-list">
              {unit.topics.map((topic, index) => (
                <TopicRow
                  key={topic.id}
                  classroomId={classroomId}
                  subject={subject}
                  gradeLevel={gradeLevel}
                  topic={topic}
                  indexLabel={`${number}.${index + 1}`}
                  highlighted={highlightedTopicId === topic.id}
                  canMoveUp={index > 0}
                  canMoveDown={index < unit.topics.length - 1}
                  lessons={lessonsByTopic.get(topic.id) ?? []}
                  assignments={assignmentsByTopic.get(topic.id) ?? []}
                  onEditTopic={(item) => onEditTopic(unit.id, item)}
                  onDeleteTopic={onDeleteTopic}
                  onMoveTopic={handleMoveTopic}
                  onAddAssignment={onAddAssignment}
                  onEditAssignment={onEditAssignment}
                  onDeleteAssignment={onDeleteAssignment}
                  onTogglePublished={onTogglePublished}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      <div className="yd-unit-foot">
        <Button
          tone="quiet"
          size="sm"
          icon={<Plus size={15} strokeWidth={1.75} aria-hidden="true" />}
          onClick={() => onAddTopic(unit.id)}
        >
          {t('plan.unit.addTopic')}
        </Button>
      </div>
    </section>
  )
}
