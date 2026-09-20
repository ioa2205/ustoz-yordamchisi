'use client'

import { useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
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
import { GripVertical, ListTree, Plus, Trash2 } from 'lucide-react'
import type { SyllabusTopic, SyllabusUnit } from '@app/types'
import { Button, Empty, LoadingRows, Pill, Plate, Problem, cx, useConfirm } from '@/components/ua'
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
} from './hooks'

/** A one-line "add" field: type, press Enter (or the button). */
function InlineAdd({
  placeholder,
  buttonLabel,
  onAdd,
  raised,
}: {
  placeholder: string
  buttonLabel: string
  onAdd: (title: string) => void
  raised?: boolean
}) {
  const [value, setValue] = useState('')
  function submit(event: FormEvent) {
    event.preventDefault()
    const title = value.trim()
    if (!title) return
    onAdd(title)
    setValue('')
  }
  return (
    <form className={cx('ua-inline-add', raised && 'ua-raised')} onSubmit={submit}>
      <input
        className="ua-input"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={200}
      />
      <Button type="submit" icon={<Plus size={17} aria-hidden="true" />} disabled={!value.trim()}>
        {buttonLabel}
      </Button>
    </form>
  )
}

/** Text that edits in place and saves when it loses focus. */
function InlineTitle({
  value,
  label,
  onSave,
  className,
}: {
  value: string
  label: string
  onSave: (next: string) => void
  className?: string
}) {
  return (
    <input
      key={value}
      className={cx('ua-inline-title', className)}
      defaultValue={value}
      aria-label={label}
      maxLength={200}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          e.currentTarget.value = value
          e.currentTarget.blur()
        }
      }}
      onBlur={(e) => {
        const next = e.target.value.trim()
        if (!next) e.target.value = value
        else if (next !== value) onSave(next)
      }}
    />
  )
}

function SortableTopic({
  topic,
  index,
  onRename,
  onDelete,
}: {
  topic: SyllabusTopic
  index: string
  onRename: (title: string) => void
  onDelete: () => void
}) {
  const t = useTranslations('classroom.syllabus')
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: topic.id })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="ua-topic"
      data-dragging={isDragging ? '' : undefined}
    >
      <button type="button" className="ua-handle" {...attributes} {...listeners} aria-label={t('dragTopic', { title: topic.title })}>
        <GripVertical size={16} aria-hidden="true" />
      </button>
      <span className="ua-topic-no">{index}</span>
      <InlineTitle value={topic.title} label={t('topicName')} onSave={onRename} />
      <Button tone="ghost" size="sm" iconOnly className="ua-reveal" aria-label={t('deleteTopic')} onClick={onDelete}>
        <Trash2 size={16} aria-hidden="true" />
      </Button>
    </li>
  )
}

function SortableUnit({ unit, number, classroomId }: { unit: SyllabusUnit; number: number; classroomId: string }) {
  const t = useTranslations('classroom.syllabus')
  const common = useTranslations('common')
  const confirm = useConfirm()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: unit.id })
  const createTopic = useCreateTopic(classroomId)
  const updateTopic = useUpdateTopic(classroomId)
  const deleteTopic = useDeleteTopic(classroomId)
  const updateUnit = useUpdateUnit(classroomId)
  const deleteUnit = useDeleteUnit(classroomId)
  const reorderTopics = useReorderTopics(classroomId)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function onTopicDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const ids = unit.topics.map((topic) => topic.id)
    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
    reorderTopics.mutate({ unitId: unit.id, topicIds: next })
  }

  const ask = (title: string) =>
    confirm({
      title,
      confirmLabel: common('delete'),
      cancelLabel: common('cancel'),
      closeLabel: common('close'),
    })

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="ua-card ua-unit"
      data-dragging={isDragging ? '' : undefined}
      aria-label={unit.title}
    >
      <div className="ua-unit-head">
        <button type="button" className="ua-handle" {...attributes} {...listeners} aria-label={t('dragUnit', { title: unit.title })}>
          <GripVertical size={18} aria-hidden="true" />
        </button>
        <Plate kind="accent" size="sm">
          {number}
        </Plate>
        <InlineTitle
          value={unit.title}
          label={t('unitName')}
          className="ua-inline-heading"
          onSave={(title) => updateUnit.mutate({ id: unit.id, body: { title } })}
        />
        <Pill>{t('topics', { count: unit.topics.length })}</Pill>
        <Button
          tone="ghost"
          size="sm"
          iconOnly
          aria-label={t('deleteUnit')}
          onClick={() => void ask(t('confirmDeleteUnit')).then((ok) => ok && deleteUnit.mutate(unit.id))}
        >
          <Trash2 size={17} aria-hidden="true" />
        </Button>
      </div>

      {unit.topics.length > 0 ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onTopicDragEnd}>
          <SortableContext items={unit.topics.map((topic) => topic.id)} strategy={verticalListSortingStrategy}>
            <ol className="ua-topics">
              {unit.topics.map((topic, index) => (
                <SortableTopic
                  key={topic.id}
                  topic={topic}
                  index={`${number}.${index + 1}`}
                  onRename={(title) => updateTopic.mutate({ id: topic.id, body: { title } })}
                  onDelete={() => void ask(t('confirmDeleteTopic')).then((ok) => ok && deleteTopic.mutate(topic.id))}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      ) : null}

      <InlineAdd
        placeholder={t('topicTitle')}
        buttonLabel={t('addTopic')}
        onAdd={(title) => createTopic.mutate({ unitId: unit.id, body: { title } })}
      />
    </section>
  )
}

/** The class's syllabus: units, each with its topics, in teaching order. */
export function SyllabusTree({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.syllabus')
  const common = useTranslations('common')
  const query = useClassroomSyllabus(classroomId)
  const createUnit = useCreateUnit(classroomId)
  const reorderUnits = useReorderUnits(classroomId)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const units = query.data?.units ?? []

  function onUnitDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const ids = units.map((unit) => unit.id)
    reorderUnits.mutate(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
  }

  if (query.isLoading) {
    return (
      <section className="ua-card">
        <LoadingRows rows={4} label={common('loading')} />
      </section>
    )
  }
  if (query.isError) {
    return (
      <section className="ua-card">
        <Problem title={t('errorTitle')} retryLabel={common('retry')} onRetry={() => void query.refetch()} />
      </section>
    )
  }

  const addUnit = (
    <InlineAdd
      raised
      placeholder={t('unitTitle')}
      buttonLabel={t('addUnit')}
      onAdd={(title) => createUnit.mutate({ title })}
    />
  )

  if (units.length === 0) {
    return (
      <section className="ua-card ua-in">
        <Empty icon={<ListTree size={22} />} title={t('emptyTitle')} body={t('emptyBody')} />
        <div className="ua-gap-top">{addUnit}</div>
      </section>
    )
  }

  return (
    <>
      <p className="ua-hint ua-in">{t('sub')}</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onUnitDragEnd}>
        <SortableContext items={units.map((unit) => unit.id)} strategy={verticalListSortingStrategy}>
          <div className="ua-stack">
            {units.map((unit, index) => (
              <SortableUnit key={unit.id} unit={unit} number={index + 1} classroomId={classroomId} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <div className="ua-in">{addUnit}</div>
    </>
  )
}
