'use client'

import { MessageSquare } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Intervention, InterventionStatus, RiskLevel } from '@app/types'
import { Avatar, Button, Chip, Spark, type ChipTone } from '@/components/desk'
import { useWhen } from '@/lib/use-when'

const STATUS_TONE: Record<InterventionStatus, ChipTone> = {
  SUGGESTED: 'amber',
  PLANNED: 'neutral',
  IN_PROGRESS: 'sky',
  COMPLETED: 'green',
  CANCELLED: 'neutral',
}

export interface PlanCardProps {
  plan: Intervention
  riskLevel?: RiskLevel | undefined
  selected: boolean
  onSelect: (planId: string) => void
  onAccept: (planId: string) => void
  onDismiss: (planId: string) => void
}

export function PlanCard({
  plan,
  riskLevel,
  selected,
  onSelect,
  onAccept,
  onDismiss,
}: PlanCardProps) {
  const t = useTranslations('app')
  const when = useWhen()

  const studentName = plan.studentName?.trim() || '—'
  const isSuggested = plan.status === 'SUGGESTED'
  const stamp = plan.completedAt ?? plan.startedAt ?? plan.createdAt
  const notesCount = plan.notes?.length ?? 0

  return (
    <li
      className="yd-plan-card"
      data-suggested={isSuggested ? '' : undefined}
      data-selected={selected ? '' : undefined}
    >
      {isSuggested ? (
        <span className="yd-plan-card-badge">
          <Spark size="sm" />
          <span>{t('support.card.assistantProposal')}</span>
        </span>
      ) : null}

      <div className="yd-plan-card-top">
        <div className="yd-plan-card-student">
          <Avatar name={studentName} size="sm" />
          <span className="yd-plan-card-student-name">{studentName}</span>
        </div>

        {!isSuggested ? (
          <Chip tone={STATUS_TONE[plan.status]}>
            {t(`support.status.${plan.status}`)}
          </Chip>
        ) : riskLevel === 'HIGH' || riskLevel === 'CRITICAL' ? (
          <Chip tone="amber" dot>
            {t(`students.risk.${riskLevel}`)}
          </Chip>
        ) : null}
      </div>

      <button
        type="button"
        className="yd-plan-card-open"
        aria-label={`${plan.title} — ${t('support.card.openDetails')}`}
        aria-expanded={selected}
        onClick={() => onSelect(plan.id)}
      >
        <span className="yd-plan-card-title">{plan.title}</span>
        {plan.aiRationale ? (
          <p className="yd-plan-card-why">{plan.aiRationale}</p>
        ) : plan.description ? (
          <p className="yd-plan-card-why">{plan.description}</p>
        ) : null}
      </button>

      <div className="yd-plan-card-meta">
        <span>
          {t(`support.types.${plan.type}`)} · {when(stamp)}
        </span>
        {notesCount > 0 ? (
          <span className="yd-plan-card-student">
            <MessageSquare size={12} strokeWidth={1.75} aria-hidden="true" />
            <span>{t('support.card.notesCount', { count: notesCount })}</span>
          </span>
        ) : null}
      </div>

      {isSuggested ? (
        <div className="yd-plan-card-actions">
          <Button
            tone="primary"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              onAccept(plan.id)
            }}
          >
            {t('support.card.accept')}
          </Button>
          <Button
            tone="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              onDismiss(plan.id)
            }}
          >
            {t('support.card.dismiss')}
          </Button>
        </div>
      ) : null}
    </li>
  )
}
