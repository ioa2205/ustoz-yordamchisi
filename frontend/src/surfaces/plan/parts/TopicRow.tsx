'use client'

import Link from 'next/link'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Assignment, SyllabusTopic } from '@app/types'
import {
  IconButton,
  LinkButton,
  Menu,
  MenuGap,
  MenuItem,
  Spark,
} from '@/components/desk'
import { routes } from '@/lib/routes'
import type { PlanLessonLink } from '../plan-model'
import { AssignmentRow } from './AssignmentRow'

export interface TopicRowProps {
  classroomId: string
  subject?: string | null | undefined
  gradeLevel?: string | null | undefined
  topic: SyllabusTopic
  indexLabel: string
  highlighted: boolean
  canMoveUp: boolean
  canMoveDown: boolean
  lessons: PlanLessonLink[]
  assignments: Assignment[]
  onEditTopic: (topic: SyllabusTopic) => void
  onDeleteTopic: (topic: SyllabusTopic) => void
  onMoveTopic: (topicId: string, delta: -1 | 1) => void
  onAddAssignment: (topicId: string) => void
  onEditAssignment: (assignment: Assignment) => void
  onDeleteAssignment: (assignment: Assignment) => void
  onTogglePublished: (assignment: Assignment, published: boolean) => void
}

export function TopicRow({
  classroomId,
  subject,
  gradeLevel,
  topic,
  indexLabel,
  highlighted,
  canMoveUp,
  canMoveDown,
  lessons,
  assignments,
  onEditTopic,
  onDeleteTopic,
  onMoveTopic,
  onAddAssignment,
  onEditAssignment,
  onDeleteAssignment,
  onTogglePublished,
}: TopicRowProps) {
  const t = useTranslations('app')
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: topic.id, transition: { duration: 200, easing: 'var(--yd-ease)' } })

  const prepareHref = routes.create({
    kind: 'lesson',
    classroomId,
    topic: topic.title,
    ...(subject ? { subject } : {}),
    ...(gradeLevel ? { grade: gradeLevel } : {}),
  })

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="yd-topic-row"
      data-highlighted={highlighted ? '' : undefined}
      data-dragging={isDragging ? '' : undefined}
    >
      <div className="yd-topic-top">
        <div className="yd-topic-lead">
          <button
            type="button"
            className="yd-drag-handle"
            aria-label={t('plan.topic.dragTopic', { title: topic.title })}
            {...attributes}
            {...listeners}
          >
            <GripVertical size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <span className="yd-topic-no">{indexLabel}</span>

          <div className="yd-topic-ident">
            <h3 className="yd-topic-title">{topic.title}</h3>
            {topic.description ? (
              <p className="yd-topic-desc">{topic.description}</p>
            ) : null}

            {lessons.length > 0 ? (
              <div className="yd-topic-links">
                {lessons.map((lesson) => {
                  const isDraft = lesson.reviewedAt === null
                  return (
                    <Link
                      key={lesson.id}
                      href={routes.doc('lesson', lesson.id)}
                      className="yd-topic-lesson-link"
                      data-draft={isDraft ? '' : undefined}
                    >
                      {isDraft ? (
                        <Spark size="sm" />
                      ) : (
                        <BookOpen size={13} strokeWidth={1.75} aria-hidden="true" />
                      )}
                      <span className="yd-topic-lesson-title">
                        {lesson.title || t('plan.topic.linkedLesson')}
                      </span>
                      {isDraft ? <span>· {t('plan.topic.linkedDraft')}</span> : null}
                    </Link>
                  )
                })}
              </div>
            ) : null}
          </div>
        </div>

        <div className="yd-topic-actions">
          <LinkButton tone="assist" size="sm" href={prepareHref}>
            {t('plan.topic.prepare')}
          </LinkButton>

          <Menu
            trigger={
              <IconButton
                tone="ghost"
                size="sm"
                label={t('plan.topic.more', { title: topic.title })}
                icon={<MoreHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />}
              />
            }
          >
            <MenuItem
              icon={<Plus size={15} strokeWidth={1.75} aria-hidden="true" />}
              onSelect={() => onAddAssignment(topic.id)}
            >
              {t('plan.topic.addAssignmentForTopic')}
            </MenuItem>
            <MenuItem
              icon={<Pencil size={15} strokeWidth={1.75} aria-hidden="true" />}
              onSelect={() => onEditTopic(topic)}
            >
              {t('plan.topic.editTopic')}
            </MenuItem>
            {canMoveUp ? (
              <MenuItem
                icon={<ArrowUp size={15} strokeWidth={1.75} aria-hidden="true" />}
                onSelect={() => onMoveTopic(topic.id, -1)}
              >
                {t('plan.topic.moveUp')}
              </MenuItem>
            ) : null}
            {canMoveDown ? (
              <MenuItem
                icon={<ArrowDown size={15} strokeWidth={1.75} aria-hidden="true" />}
                onSelect={() => onMoveTopic(topic.id, 1)}
              >
                {t('plan.topic.moveDown')}
              </MenuItem>
            ) : null}
            <MenuGap />
            <MenuItem
              tone="danger"
              icon={<Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />}
              onSelect={() => onDeleteTopic(topic)}
            >
              {t('plan.topic.deleteTopic')}
            </MenuItem>
          </Menu>
        </div>
      </div>

      {assignments.length > 0 ? (
        <ul className="yd-asg-list">
          {assignments.map((assignment) => (
            <AssignmentRow
              key={assignment.id}
              assignment={assignment}
              onEdit={onEditAssignment}
              onDelete={onDeleteAssignment}
              onTogglePublished={onTogglePublished}
            />
          ))}
        </ul>
      ) : null}
    </li>
  )
}
