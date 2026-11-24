import type { Assignment, Paginated, SyllabusUnit } from '@app/types'

export interface PlanLessonLink {
  id: string
  title: string
  topicId: string | null
  reviewedAt: string | null
}

/** Extract topic-linkable lesson summaries from `useLessons` infinite pages. */
export function extractPlanLessons(
  pages: ReadonlyArray<Paginated<Record<string, unknown>>> | undefined,
): PlanLessonLink[] {
  if (!pages) return []
  const out: PlanLessonLink[] = []
  for (const page of pages) {
    if (!Array.isArray(page.items)) continue
    for (const item of page.items) {
      const id = typeof item.id === 'string' ? item.id : null
      if (!id) continue
      const title = typeof item.title === 'string' ? item.title : ''
      const topicId = typeof item.topicId === 'string' ? item.topicId : null
      const reviewedAt = typeof item.reviewedAt === 'string' ? item.reviewedAt : null
      out.push({ id, title, topicId, reviewedAt })
    }
  }
  return out
}

/**
 * Group assignments by their `topicId`. Assignments with no `topicId` (or whose
 * topicId does not match any existing topic) belong to `unlinked` ("Other work").
 */
export function groupAssignmentsByTopic(
  units: readonly SyllabusUnit[],
  assignments: readonly Assignment[],
): {
  byTopic: Map<string, Assignment[]>
  unlinked: Assignment[]
} {
  const validTopicIds = new Set<string>()
  for (const unit of units) {
    for (const topic of unit.topics) {
      validTopicIds.add(topic.id)
    }
  }

  const byTopic = new Map<string, Assignment[]>()
  const unlinked: Assignment[] = []

  for (const assignment of assignments) {
    if (assignment.topicId && validTopicIds.has(assignment.topicId)) {
      const list = byTopic.get(assignment.topicId) ?? []
      list.push(assignment)
      byTopic.set(assignment.topicId, list)
    } else {
      unlinked.push(assignment)
    }
  }

  return { byTopic, unlinked }
}

/** Group linked lesson plans by `topicId`. */
export function groupLessonsByTopic(
  lessons: readonly PlanLessonLink[],
): Map<string, PlanLessonLink[]> {
  const map = new Map<string, PlanLessonLink[]>()
  for (const lesson of lessons) {
    if (!lesson.topicId) continue
    const list = map.get(lesson.topicId) ?? []
    list.push(lesson)
    map.set(lesson.topicId, list)
  }
  return map
}

/** Swap an element at `index` with its neighbour (`-1` up, `1` down) for keyboard reorder. */
export function moveItemInIds(
  ids: readonly string[],
  index: number,
  delta: -1 | 1,
): string[] | null {
  const target = index + delta
  if (index < 0 || index >= ids.length || target < 0 || target >= ids.length) {
    return null
  }
  const next = [...ids]
  const currentId = next[index]
  const targetId = next[target]
  if (currentId === undefined || targetId === undefined) return null
  next[index] = targetId
  next[target] = currentId
  return next
}
