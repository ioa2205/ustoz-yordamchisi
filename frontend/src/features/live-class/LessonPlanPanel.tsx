'use client'

import { BookOpen } from 'lucide-react'
import { Empty } from '@/components/ua'
import { SummaryContent } from '@/features/scribe/widget-parts'
import { extractPlanBody, planTitle } from './useLessonPlan'

/** The linked lesson plan beside the recording, collapsible to save room. */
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
    return <Empty icon={<BookOpen size={22} aria-hidden="true" />} title={emptyLabel} body={emptyDescription} />
  }
  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="ua-gen-lines">
        <span className="ua-skel" style={{ width: '70%', height: 18 }} />
        <span className="ua-skel" style={{ width: '100%' }} />
        <span className="ua-skel" style={{ width: '85%' }} />
        <span className="ua-skel" style={{ width: '60%' }} />
      </div>
    )
  }
  const title = planTitle(plan)
  return (
    <details className="ua-plan-details-box" open>
      <summary>{title ?? emptyLabel}</summary>
      <div className="ua-plan-body">
        <SummaryContent content={extractPlanBody(plan)} />
      </div>
    </details>
  )
}
