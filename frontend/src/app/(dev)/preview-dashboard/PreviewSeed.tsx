'use client'

import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { NotificationItem, NotificationListResponse } from '@app/types'
import { qk } from '@/lib/query/keys'

const CLASSES = [
  { id: 'c4', name: '7-B', subject: 'Matematika', studentCount: 26, archivedAt: null },
  { id: 'c3', name: '8-C', subject: 'Geometriya', studentCount: 29, archivedAt: null },
  { id: 'c1', name: '9-A', subject: 'Algebra', studentCount: 28, archivedAt: null },
  { id: 'c2', name: '10-A', subject: 'Matematika', studentCount: 30, archivedAt: null },
]

function notices(now: number): NotificationItem[] {
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString()
  const job = (id: string, type: string, queue: string, jobName: string, minutes: number, read: boolean) => ({
    id,
    type,
    title: 'Ai Generation ready',
    body: type === 'job_failed' ? 'Gemini request failed: 403' : null,
    payload: { queue, jobName, jobId: id },
    readAt: read ? ago(minutes - 1) : null,
    createdAt: ago(minutes),
  })
  return [
    job('n1', 'job_completed', 'ai-generation', 'lesson-plan', 5, false),
    job('n2', 'job_failed', 'ai-generation', 'quiz-generate', 125, false),
    job('n3', 'job_completed', 'sync-google-calendar', 'sync-google-calendar:calendar', 26 * 60, true),
    job('n4', 'job_completed', 'ai-generation', 'resource-generate', 3 * 24 * 60, true),
  ]
}

/**
 * DEV-ONLY. An isolated, pre-filled query cache for the dashboard harness, so
 * the top-bar search (classes) and the bell (notifications) can be seen with
 * content and no backend. Students and materials still ask the absent server,
 * which shows the search's "can't search right now" note.
 */
export function PreviewSeed({ children, empty }: { children: ReactNode; empty: boolean }) {
  const [client] = useState(() => {
    const seeded = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          refetchOnMount: false,
          refetchOnWindowFocus: false,
          staleTime: Infinity,
          gcTime: Infinity,
        },
      },
    })
    seeded.setQueryData(qk.classrooms.list({ archived: false, pageSize: 50 }), {
      pages: [{ items: empty ? [] : CLASSES, pageInfo: { nextCursor: null, hasMore: false } }],
      pageParams: [null],
    })
    const items = empty ? [] : notices(Date.now())
    const unreadCount = items.filter((item) => !item.readAt).length
    const list: NotificationListResponse = { items, nextCursor: null, unreadCount }
    seeded.setQueryData(qk.notifications.list({ limit: 30 }), list)
    seeded.setQueryData(['notifications', 'unread-count'], { count: unreadCount })
    return seeded
  })

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
