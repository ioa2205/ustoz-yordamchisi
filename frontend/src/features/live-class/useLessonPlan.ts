'use client'

import { useQuery } from '@tanstack/react-query'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

export function useLessonPlan(id: string | null) {
  return useQuery({
    queryKey: qk.lessons.detail(id ?? 'none'),
    enabled: Boolean(id),
    queryFn: async (): Promise<Record<string, unknown>> =>
      call(api.GET('/lessons/{id}', { params: { path: { id: id! } } })),
  })
}

const METADATA_KEYS = new Set(['id', 'ownerId', 'userId', 'createdAt', 'updatedAt', 'deletedAt'])

/** Find the lesson-plan body within the record (content/plan/data) or strip metadata. */
export function extractPlanBody(record: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!record) return {}
  for (const key of ['content', 'plan', 'data', 'body']) {
    const value = record[key]
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>
    }
  }
  return Object.fromEntries(Object.entries(record).filter(([k]) => !METADATA_KEYS.has(k)))
}

export function planTitle(record: Record<string, unknown> | undefined): string | null {
  const title = record?.title ?? (extractPlanBody(record) as { title?: unknown }).title
  return typeof title === 'string' ? title : null
}

/** Compact text for the AI chat context (capped to keep the payload small). */
export function planToContext(record: Record<string, unknown> | undefined, maxChars = 16000): string {
  const body = extractPlanBody(record)
  const text = JSON.stringify(body, null, 1)
  return text.length > maxChars ? text.slice(0, maxChars) : text
}
