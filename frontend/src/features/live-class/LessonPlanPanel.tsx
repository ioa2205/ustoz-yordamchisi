'use client'

import { Loader2 } from 'lucide-react'
import { EmptyState } from '@app/ui'
import { SummaryContent } from '@/features/scribe/widget-parts'
import { extractPlanBody, planTitle } from './useLessonPlan'

export function LessonPlanPanel({
  plan,
  isLoading,
  hasLessonPlan,
  emptyLabel,
}: {
  plan: Record<string, unknown> | undefined
  isLoading: boolean
  hasLessonPlan: boolean
  emptyLabel: string
}) {
  if (!hasLessonPlan) {
    return <EmptyState title={emptyLabel} description="" />
  }
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
      </div>
    )
  }
  const title = planTitle(plan)
  const body = extractPlanBody(plan)
  return (
    <div className="space-y-4">
      {title ? <h2 className="text-lg font-semibold">{title}</h2> : null}
      <SummaryContent content={body} />
    </div>
  )
}
