'use client'

import type { Intervention, RiskLevel } from '@app/types'
import { Chip, Spark } from '@/components/desk'
import { PlanCard } from './PlanCard'

export interface SupportColumnProps {
  id: string
  title: string
  emptyLabel: string
  assistant?: boolean | undefined
  plans: Intervention[]
  riskLevels: Map<string, RiskLevel>
  selectedPlanId: string | null
  onSelectPlan: (planId: string) => void
  onAcceptPlan: (planId: string) => void
  onDismissPlan: (planId: string) => void
}

export function SupportColumn({
  id,
  title,
  emptyLabel,
  assistant = false,
  plans,
  riskLevels,
  selectedPlanId,
  onSelectPlan,
  onAcceptPlan,
  onDismissPlan,
}: SupportColumnProps) {
  return (
    <section className="yd-support-col" aria-labelledby={id}>
      <div className="yd-support-col-head">
        <div className="yd-support-col-title-wrap">
          {assistant ? <Spark size="sm" /> : null}
          <h2 id={id} className="yd-support-col-title">
            {title}
          </h2>
        </div>
        <Chip tone={assistant && plans.length > 0 ? 'amber' : 'neutral'}>
          {plans.length}
        </Chip>
      </div>

      {plans.length === 0 ? (
        <p className="yd-support-col-empty">{emptyLabel}</p>
      ) : (
        <ul className="yd-support-col-list">
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              riskLevel={riskLevels.get(plan.studentId)}
              selected={selectedPlanId === plan.id}
              onSelect={onSelectPlan}
              onAccept={onAcceptPlan}
              onDismiss={onDismissPlan}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
