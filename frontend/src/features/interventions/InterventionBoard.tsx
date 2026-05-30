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
      className={cn('cursor-grab space-y-1.5 p-3', isDragging && 'opacity-50 shadow-panel')}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-tight">{intervention.title}</p>
        <RiskScoreBadge score={risk} size="sm" />
      </div>
      <p className="truncate text-xs text-muted-foreground">
        {intervention.studentName ?? intervention.studentId}
      </p>
      <Badge variant="outline">{tType(intervention.type)}</Badge>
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
    <div className="flex w-64 shrink-0 flex-col">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-sm font-medium">{tStatus(status)}</span>
        <Badge variant="secondary">{items.length}</Badge>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          'flex min-h-32 flex-1 flex-col gap-2 rounded-lg border border-dashed p-2 transition-colors',
          isOver && 'border-primary bg-accent-50',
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

  const suggesting = suggest.isPending || suggest.job?.status === 'active' || suggest.job?.status === 'queued'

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
            <SelectItem value={ALL}>{t('allTypes')}</SelectItem>
            <SelectItem value="7">7d</SelectItem>
            <SelectItem value="30">30d</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {atRisk.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 p-3">
          <Sparkles className="h-4 w-4 text-muted-foreground" />
          {atRisk.slice(0, 6).map((r) => (
            <AppButton
              key={r.studentId}
              size="sm"
              variant="outline"
              disabled={suggesting}
              onClick={() => suggest.suggest(r.studentId)}
            >
              {suggesting ? t('suggesting') : `${t('suggest')}: ${r.studentName ?? r.studentId}`}
            </AppButton>
          ))}
        </div>
      ) : null}

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-2">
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
