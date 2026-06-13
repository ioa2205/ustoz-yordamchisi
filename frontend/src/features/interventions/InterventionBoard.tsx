'use client'

import { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { Sparkles } from 'lucide-react'
import { interventionTypes } from '@app/zod-schemas/academic'
import type { Intervention, InterventionStatus, RiskScore } from '@app/types'
import {
  AppButton,
  Badge,
  Card,
  ErrorState,
  LoadingState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
  toast,
} from '@app/ui'
import { useInterventions, useMoveIntervention, useRiskScores } from './hooks'
import { useSuggestInterventions } from '@/features/students/hooks'
import { RiskScoreBadge } from '@/features/_shared/RiskScoreBadge'
import { getFromCacheList } from '@/features/_shared/format'

const COLUMNS: InterventionStatus[] = [
  'SUGGESTED',
  'PLANNED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
]

// Status → semantic dot tone so the kanban reads as a left→right flow at a
// glance (never coral — coral is reserved for AI surfaces, §2.2).
const STATUS_DOT: Record<InterventionStatus, string> = {
  SUGGESTED: 'bg-muted-foreground/40',
  PLANNED: 'bg-info',
  IN_PROGRESS: 'bg-warning',
  COMPLETED: 'bg-success',
  CANCELLED: 'bg-muted-foreground/40',
}
const ALL = '__all__'
const WINDOWS = [
  { value: ALL, days: 0 },
  { value: '7', days: 7 },
  { value: '30', days: 30 },
]

function DraggableCard({
  intervention,
  risk,
}: {
  intervention: Intervention
  risk: RiskScore | undefined
}) {
  const tType = useTranslations('classroom.interventions.type')
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: intervention.id,
  })
  return (
    <Card
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn(
        'cursor-grab space-y-1.5 border-border bg-card p-3 transition-shadow active:cursor-grabbing',
        isDragging && 'opacity-60 shadow-[var(--shadow-pop)]',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-tight">{intervention.title}</p>
        <RiskScoreBadge score={risk} size="sm" />
      </div>
      <p className="truncate text-xs text-muted-foreground">
        {intervention.studentName ?? intervention.studentId}
      </p>
      <Badge variant="outline" className="font-normal">
        {tType(intervention.type)}
      </Badge>
    </Card>
  )
}

function Column({
  status,
  items,
  riskByStudent,
}: {
  status: InterventionStatus
  items: Intervention[]
  riskByStudent: Map<string, RiskScore>
}) {
  const tStatus = useTranslations('classroom.interventions.status')
  const ti = useTranslations('classroom.interventions')
  const { setNodeRef, isOver } = useDroppable({ id: status })
  return (
    <div className="flex w-64 shrink-0 snap-start flex-col">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="flex items-center gap-2 text-sm font-medium">
          <span className={cn('size-2 rounded-full', STATUS_DOT[status])} aria-hidden="true" />
          {tStatus(status)}
        </span>
        <Badge variant="secondary">{items.length}</Badge>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          'flex min-h-32 flex-1 flex-col gap-2 rounded-lg border border-dashed border-border bg-secondary/30 p-2 transition-colors',
          isOver && 'border-solid border-accent bg-accent-50',
        )}
      >
        {items.length === 0 ? (
          <p className="px-1 py-4 text-center text-xs text-muted-foreground">{ti('empty')}</p>
        ) : (
          items.map((i) => (
            <DraggableCard key={i.id} intervention={i} risk={riskByStudent.get(i.studentId)} />
          ))
        )}
      </div>
    </div>
  )
}

export function InterventionBoard({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.interventions')
  const tType = useTranslations('classroom.interventions.type')
  const tRisk = useTranslations('classroom.risk.level')
  const tc = useTranslations('classroom.common')
  const query = useInterventions(classroomId)
  const riskQuery = useRiskScores(classroomId)
  const move = useMoveIntervention(classroomId)
  const suggest = useSuggestInterventions()

  const [typeFilter, setTypeFilter] = useState(ALL)
  const [riskFilter, setRiskFilter] = useState(ALL)
  const [windowFilter, setWindowFilter] = useState(ALL)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const riskByStudent = useMemo(() => {
    const m = new Map<string, RiskScore>()
    for (const r of getFromCacheList<RiskScore>(riskQuery.data?.pages)) m.set(r.studentId, r)
    return m
  }, [riskQuery.data])

  const atRisk = useMemo(
    () =>
      getFromCacheList<RiskScore>(riskQuery.data?.pages).filter(
        (r) => r.level === 'HIGH' || r.level === 'CRITICAL',
      ),
    [riskQuery.data],
  )

  useEffect(() => {
    if (suggest.job?.status === 'completed') {
      toast.success(t('suggest'))
      suggest.reset()
    } else if (suggest.job?.status === 'failed') {
      suggest.reset()
    }
  }, [suggest.job?.status, suggest, t])

  const filtered = useMemo(() => {
    const all = query.data ?? []
    const cutoff = (() => {
      const win = WINDOWS.find((w) => w.value === windowFilter)
      if (!win || win.days === 0) return 0
      return Date.now() - win.days * 24 * 60 * 60 * 1000
    })()
    return all.filter((i) => {
      if (typeFilter !== ALL && i.type !== typeFilter) return false
      if (riskFilter !== ALL && riskByStudent.get(i.studentId)?.level !== riskFilter) return false
      if (cutoff && new Date(i.createdAt).getTime() < cutoff) return false
      return true
    })
  }, [query.data, typeFilter, riskFilter, windowFilter, riskByStudent])

  const byStatus = useMemo(() => {
    const map = new Map<InterventionStatus, Intervention[]>()
    for (const c of COLUMNS) map.set(c, [])
    for (const i of filtered) map.get(i.status)?.push(i)
    return map
  }, [filtered])

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (!over) return
    const status = over.id as InterventionStatus
    const card = (query.data ?? []).find((i) => i.id === active.id)
    if (card && card.status !== status) move.mutate({ id: card.id, status })
  }

  if (query.isLoading) return <div className="pt-4"><LoadingState /></div>
  if (query.isError)
    return <div className="pt-4"><ErrorState title={tc('loadFailed')} onRetry={() => query.refetch()} /></div>

  const suggesting =
    suggest.isPending || suggest.job?.status === 'active' || suggest.job?.status === 'queued'

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder={t('filterType')} /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t('allTypes')}</SelectItem>
            {interventionTypes.map((ty) => (
              <SelectItem key={ty} value={ty}>{tType(ty)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={riskFilter} onValueChange={setRiskFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder={t('filterRisk')} /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t('allRisk')}</SelectItem>
            {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((lvl) => (
              <SelectItem key={lvl} value={lvl}>{tRisk(lvl)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={windowFilter} onValueChange={setWindowFilter}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t('allTime')}</SelectItem>
            <SelectItem value="7">7d</SelectItem>
            <SelectItem value="30">30d</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* AI suggestion panel — coral, the only AI-accented surface here (plan.md §2.2). */}
      {atRisk.length > 0 ? (
        <section className="space-y-3 rounded-lg border border-ai/25 bg-ai-soft p-3">
          <div className="flex items-center gap-2 text-ai-strong">
            <Sparkles className="size-4" />
            <span className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.18em]">
              {t('aiSuggestions')}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {atRisk.slice(0, 6).map((r) => (
              <AppButton
                key={r.studentId}
                size="sm"
                variant="ai"
                disabled={suggesting}
                onClick={() => suggest.suggest(r.studentId)}
              >
                <Sparkles className="mr-1.5 h-4 w-4" />
                {suggesting ? t('suggesting') : (r.studentName ?? r.studentId)}
              </AppButton>
            ))}
          </div>
        </section>
      ) : null}

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:snap-none">
          {COLUMNS.map((status) => (
            <Column
              key={status}
              status={status}
              items={byStatus.get(status) ?? []}
              riskByStudent={riskByStudent}
            />
          ))}
        </div>
      </DndContext>
    </div>
  )
}
