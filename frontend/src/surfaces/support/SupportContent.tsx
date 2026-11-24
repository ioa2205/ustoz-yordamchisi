'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { Plus, RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type {
  Intervention,
  InterventionStatus,
  RiskLevel,
  RiskScore,
  Student,
} from '@app/types'
import {
  Avatar,
  Button,
  Card,
  CardHead,
  Chip,
  Empty,
  LoadingRows,
  Note,
  Problem,
  Switch,
} from '@/components/desk'
import type { WidgetStatus } from '@/components/dashboard/model'
import { isFlagged, latestPerStudent } from '@/features/classrooms/class-pulse'
import { routes } from '@/lib/routes'
import { CreatePlanDialog, type CreatePlanPayload } from './parts/CreatePlanDialog'
import { PlanPanel } from './parts/PlanPanel'
import { SupportColumn } from './parts/SupportColumn'

function SupportEmptyIllustration() {
  return (
    <svg
      width="88"
      height="58"
      viewBox="0 0 88 58"
      fill="none"
      aria-hidden="true"
    >
      <rect x="4" y="8" width="24" height="42" rx="7" fill="var(--yd-amber-wash)" />
      <circle cx="11" cy="16" r="3" fill="var(--yd-amber)" />
      <rect x="32" y="8" width="24" height="42" rx="7" fill="var(--yd-paper)" />
      <rect x="37" y="16" width="14" height="5" rx="2.5" fill="var(--yd-sky-wash)" />
      <rect x="60" y="8" width="24" height="42" rx="7" fill="var(--yd-paper)" />
      <rect x="65" y="16" width="14" height="5" rx="2.5" fill="var(--yd-green-wash)" />
    </svg>
  )
}

export interface SupportContentProps {
  classroomId: string
  status: WidgetStatus
  interventions: Intervention[]
  riskScores: RiskScore[]
  students: Student[]
  showCancelled: boolean
  onShowCancelledChange: (next: boolean) => void
  selectedPlanId: string | null
  onSelectPlan: (planId: string | null) => void
  isPhone: boolean
  recomputingRisk: boolean
  onRecomputeRisk: () => void
  suggestingStudentId: string | null
  suggestBusy: boolean
  suggestFailed: boolean
  onSuggestFor: (studentId: string, studentName: string) => void
  onRetrySuggest: () => void
  onMovePlan: (planId: string, status: InterventionStatus) => void
  addingNote: boolean
  onAddNote: (planId: string, body: string) => Promise<void> | void
  onDeletePlan: (plan: Intervention) => void
  createOpen: boolean
  onCreateOpenChange: (open: boolean) => void
  creatingPlan: boolean
  onCreatePlan: (payload: CreatePlanPayload) => Promise<void> | void
  onRetry: () => void
}

export function SupportContent({
  classroomId,
  status,
  interventions,
  riskScores,
  students,
  showCancelled,
  onShowCancelledChange,
  selectedPlanId,
  onSelectPlan,
  isPhone,
  recomputingRisk,
  onRecomputeRisk,
  suggestingStudentId,
  suggestBusy,
  suggestFailed,
  onSuggestFor,
  onRetrySuggest,
  onMovePlan,
  addingNote,
  onAddNote,
  onDeletePlan,
  createOpen,
  onCreateOpenChange,
  creatingPlan,
  onCreatePlan,
  onRetry,
}: SupportContentProps) {
  const t = useTranslations('app')

  const latestRisk = useMemo(() => latestPerStudent(riskScores), [riskScores])
  const riskLevels = useMemo(() => {
    const map = new Map<string, RiskLevel>()
    for (const row of latestRisk) {
      map.set(row.studentId, row.level ?? row.riskLevel)
    }
    return map
  }, [latestRisk])

  const suggested = useMemo(
    () =>
      interventions
        .filter((item) => item.status === 'SUGGESTED')
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [interventions],
  )

  const active = useMemo(
    () =>
      interventions
        .filter((item) => item.status === 'PLANNED' || item.status === 'IN_PROGRESS')
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === 'IN_PROGRESS' ? -1 : 1
          return Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
        }),
    [interventions],
  )

  const done = useMemo(
    () =>
      interventions
        .filter(
          (item) =>
            item.status === 'COMPLETED' ||
            (showCancelled && item.status === 'CANCELLED'),
        )
        .sort(
          (a, b) =>
            Date.parse(b.completedAt ?? b.updatedAt) -
            Date.parse(a.completedAt ?? a.updatedAt),
        ),
    [interventions, showCancelled],
  )

  const withoutPlan = useMemo(() => {
    const covered = new Set(
      interventions
        .filter(
          (item) =>
            item.status === 'SUGGESTED' ||
            item.status === 'PLANNED' ||
            item.status === 'IN_PROGRESS',
        )
        .map((item) => item.studentId),
    )
    return latestRisk
      .filter((row) => isFlagged(row) && !covered.has(row.studentId))
      .sort((a, b) => b.composite - a.composite)
  }, [interventions, latestRisk])

  const selectedPlan = useMemo(
    () =>
      selectedPlanId
        ? interventions.find((item) => item.id === selectedPlanId) ?? null
        : null,
    [interventions, selectedPlanId],
  )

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
          title={t('support.states.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      </Card>
    )
  } else if (interventions.length === 0) {
    body = (
      <Card>
        <Empty
          mark={<SupportEmptyIllustration />}
          title={t('support.states.emptyTitle')}
          body={t('support.states.emptyBody')}
          action={
            <Button
              tone="primary"
              icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
              onClick={() => onCreateOpenChange(true)}
            >
              {t('support.toolbar.addPlan')}
            </Button>
          }
        />
      </Card>
    )
  } else {
    body = (
      <div className="yd-support-board">
        <SupportColumn
          id="support-col-suggested"
          title={t('support.columns.suggested')}
          emptyLabel={t('support.columns.suggestedEmpty')}
          assistant
          plans={suggested}
          riskLevels={riskLevels}
          selectedPlanId={selectedPlanId}
          onSelectPlan={(id) => onSelectPlan(id)}
          onAcceptPlan={(id) => onMovePlan(id, 'PLANNED')}
          onDismissPlan={(id) => onMovePlan(id, 'CANCELLED')}
        />
        <SupportColumn
          id="support-col-active"
          title={t('support.columns.active')}
          emptyLabel={t('support.columns.activeEmpty')}
          plans={active}
          riskLevels={riskLevels}
          selectedPlanId={selectedPlanId}
          onSelectPlan={(id) => onSelectPlan(id)}
          onAcceptPlan={(id) => onMovePlan(id, 'PLANNED')}
          onDismissPlan={(id) => onMovePlan(id, 'CANCELLED')}
        />
        <SupportColumn
          id="support-col-done"
          title={t('support.columns.done')}
          emptyLabel={t('support.columns.doneEmpty')}
          plans={done}
          riskLevels={riskLevels}
          selectedPlanId={selectedPlanId}
          onSelectPlan={(id) => onSelectPlan(id)}
          onAcceptPlan={(id) => onMovePlan(id, 'PLANNED')}
          onDismissPlan={(id) => onMovePlan(id, 'CANCELLED')}
        />
      </div>
    )
  }

  return (
    <div className="yd-support">
      <div className="yd-support-toolbar">
        <p className="yd-support-summary">
          {suggested.length > 0 || active.length > 0
            ? t('support.toolbar.summaryLine', {
                suggested: suggested.length,
                active: active.length,
              })
            : t('support.toolbar.summaryNone')}
        </p>

        <div className="yd-support-actions">
          <div className="yd-support-toggle">
            <Switch
              id="yd-support-show-cancelled"
              checked={showCancelled}
              onCheckedChange={onShowCancelledChange}
            />
            <label htmlFor="yd-support-show-cancelled">
              {t('support.toolbar.showCancelled')}
            </label>
          </div>

          <Button
            tone="quiet"
            icon={<RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />}
            loading={recomputingRisk}
            onClick={onRecomputeRisk}
          >
            {recomputingRisk
              ? t('support.toolbar.recomputing')
              : t('support.toolbar.recomputeRisk')}
          </Button>

          <Button
            tone="primary"
            icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => onCreateOpenChange(true)}
          >
            {t('support.toolbar.addPlan')}
          </Button>
        </div>
      </div>

      <div aria-busy={status === 'loading' || undefined}>{body}</div>

      {status === 'ready' && withoutPlan.length > 0 ? (
        <Card as="section" aria-labelledby="support-flagged-title">
          <CardHead
            titleId="support-flagged-title"
            title={t('support.withoutPlan.title')}
            sub={t('support.withoutPlan.sub')}
          />

          {suggestFailed ? (
            <Note
              tone="assistant"
              className="yd-class-frame-note"
              action={
                <Button size="sm" tone="quiet" onClick={onRetrySuggest}>
                  {t('common.retry')}
                </Button>
              }
            >
              {t('support.withoutPlan.suggestFailedNote')}
            </Note>
          ) : null}

          <ul className="yd-support-flagged-list">
            {withoutPlan.slice(0, 8).map((row) => {
              const name = row.studentName?.trim() || '—'
              const level = row.level ?? row.riskLevel
              const isMine = suggestingStudentId === row.studentId
              return (
                <li key={row.studentId} className="yd-support-flagged-row">
                  <div className="yd-support-flagged-student">
                    <Avatar name={name} size="sm" />
                    <div className="yd-support-flagged-ident">
                      <Link
                        href={routes.student(row.studentId, { classroomId })}
                        className="yd-support-flagged-link"
                      >
                        {name}
                      </Link>
                      <Chip tone="amber" dot>
                        {t(`students.risk.${level}`)}
                      </Chip>
                    </div>
                  </div>

                  <Button
                    tone="assist"
                    size="sm"
                    loading={isMine && suggestBusy}
                    disabled={suggestBusy}
                    onClick={() => onSuggestFor(row.studentId, name)}
                  >
                    {isMine && suggestBusy
                      ? t('support.withoutPlan.suggesting')
                      : t('support.withoutPlan.suggestFor')}
                  </Button>
                </li>
              )
            })}
          </ul>
        </Card>
      ) : null}

      <PlanPanel
        classroomId={classroomId}
        plan={selectedPlan}
        riskLevel={selectedPlan ? riskLevels.get(selectedPlan.studentId) : undefined}
        open={Boolean(selectedPlanId && selectedPlan)}
        isPhone={isPhone}
        addingNote={addingNote}
        onClose={() => onSelectPlan(null)}
        onMove={onMovePlan}
        onAddNote={onAddNote}
        onDelete={onDeletePlan}
      />

      <CreatePlanDialog
        open={createOpen}
        onOpenChange={onCreateOpenChange}
        students={students}
        saving={creatingPlan}
        onSubmit={onCreatePlan}
      />
    </div>
  )
}
