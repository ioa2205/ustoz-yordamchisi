'use client'

import { BookOpen } from 'lucide-react'
import { EmptyState, Skeleton } from '@app/ui'
import { SummaryContent } from '@/features/scribe/widget-parts'
import { extractPlanBody, planTitle } from './useLessonPlan'

export function LessonPlanPanel({
  plan,
  isLoading,
  hasLessonPlan,
  emptyLabel,
  emptyDescription = '',
}: {
  plan: Record<string, unknown> | undefined
  isLoading: boolean
  hasLessonPlan: boolean
  emptyLabel: string
  emptyDescription?: string
}) {
  if (!hasLessonPlan) {
    return (
      <EmptyState
        icon={<BookOpen className="size-5" aria-hidden />}
        title={emptyLabel}
        description={emptyDescription}
        className="border-dashed"
      />
    )
  }
  if (isLoading) {
    return (
      <div className="space-y-3" role="status" aria-busy="true">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-4/6" />
        <Skeleton className="h-20 w-full" />
      </div>
    )
  }
  const title = planTitle(plan)
  const body = extractPlanBody(plan)
  return (
    <div className="space-y-4">
      {title ? (
        <h2 className="font-display text-xl font-medium tracking-[-0.01em]">{title}</h2>
      ) : null}
      <SummaryContent content={body} />
    </div>
  )
}
