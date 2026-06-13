'use client'

import { useState } from 'react'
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
import {
  AppButton,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  cn,
} from '@app/ui'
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

function InlineAdd({ placeholder, onAdd }: { placeholder: string; onAdd: (title: string) => void }) {
  const [value, setValue] = useState('')
  function submit() {
    const t = value.trim()
    if (!t) return
    onAdd(t)
    setValue('')
  }
  return (
    <div className="flex items-center gap-2">
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        placeholder={placeholder}
        className="h-8"
      />
      <AppButton size="icon" variant="ghost" onClick={submit} aria-label={placeholder}>
        <Plus className="h-4 w-4" />
      </AppButton>
    </div>
  )
}

function SortableTopic({
  topic,
  onRename,
  onDelete,
}: {
  topic: SyllabusTopic
  onRename: (title: string) => void
  onDelete: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: topic.id,
  })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex items-center gap-2 rounded-md border border-border bg-background px-2 py-1 transition-shadow',
        isDragging && 'opacity-60 shadow-[var(--shadow-pop)]',
      )}
    >
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab touch-none rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
        aria-label="drag"
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <Input
        defaultValue={topic.title}
        key={topic.title}
        onBlur={(e) => e.target.value.trim() && e.target.value !== topic.title && onRename(e.target.value.trim())}
        className="h-7 border-none px-1 shadow-none focus-visible:ring-1"
      />
      <AppButton size="icon" variant="ghost" onClick={onDelete} aria-label="delete topic">
        <Trash2 className="h-3.5 w-3.5" />
      </AppButton>
    </div>
  )
}

function SortableUnit({
  unit,
  classroomId,
}: {
  unit: SyllabusUnit
  classroomId: string
}) {
  const t = useTranslations('classroom.syllabus')
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: unit.id,
  })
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

  function onTopicDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (!over || active.id === over.id) return
    const ids = unit.topics.map((tp) => tp.id)
    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
    reorderTopics.mutate({ unitId: unit.id, topicIds: next })
  }

  return (
    <Card
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('transition-shadow', isDragging && 'opacity-70 shadow-[var(--shadow-pop)]')}
    >
      <CardHeader className="flex-row items-center gap-2 space-y-0 py-3">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab touch-none rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
          aria-label="drag unit"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <Input
          defaultValue={unit.title}
          key={unit.title}
          onBlur={(e) =>
            e.target.value.trim() &&
            e.target.value !== unit.title &&
            updateUnit.mutate({ id: unit.id, body: { title: e.target.value.trim() } })
          }
          className="h-8 border-none px-1 text-base font-semibold shadow-none focus-visible:ring-1"
        />
        <AppButton
          size="icon"
          variant="ghost"
          onClick={() => confirm(t('confirmDeleteUnit')) && deleteUnit.mutate(unit.id)}
          aria-label="delete unit"
        >
          <Trash2 className="h-4 w-4" />
        </AppButton>
      </CardHeader>
      <CardContent className="space-y-2">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onTopicDragEnd}>
          <SortableContext items={unit.topics.map((tp) => tp.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-1.5">
              {unit.topics.map((tp) => (
                <SortableTopic
                  key={tp.id}
                  topic={tp}
                  onRename={(title) => updateTopic.mutate({ id: tp.id, body: { title } })}
                  onDelete={() => confirm(t('confirmDeleteTopic')) && deleteTopic.mutate(tp.id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
        <InlineAdd
          placeholder={t('topicTitle')}
          onAdd={(title) => createTopic.mutate({ unitId: unit.id, body: { title } })}
        />
      </CardContent>
    </Card>
  )
}

export function SyllabusTree({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.syllabus')
  const tc = useTranslations('classroom.common')
  const query = useClassroomSyllabus(classroomId)
  const createUnit = useCreateUnit(classroomId)
  const reorderUnits = useReorderUnits(classroomId)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const units = query.data?.units ?? []

  function onUnitDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (!over || active.id === over.id) return
    const ids = units.map((u) => u.id)
    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
    reorderUnits.mutate(next)
  }

  if (query.isLoading) return <div className="pt-4"><LoadingState /></div>
  if (query.isError)
    return <div className="pt-4"><ErrorState title={tc('loadFailed')} onRetry={() => query.refetch()} /></div>

  return (
    <div className="space-y-4 pt-4">
      {units.length === 0 ? (
        <EmptyState icon={<ListTree className="size-5" />} title={t('empty')} />
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onUnitDragEnd}>
          <SortableContext items={units.map((u) => u.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {units.map((u) => (
                <SortableUnit key={u.id} unit={u} classroomId={classroomId} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      <div className="max-w-md">
        <InlineAdd placeholder={t('unitTitle')} onAdd={(title) => createUnit.mutate({ title })} />
      </div>
    </div>
  )
}
