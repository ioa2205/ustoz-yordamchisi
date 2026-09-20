'use client'

import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ScribeSummaries } from '@app/types'
import { qk } from '@/lib/query/keys'
import { ScribeProvider } from '@/features/scribe/ScribeProvider'
import { ClassScribeWidget } from '@/features/scribe/ClassScribeWidget'
import { useScribeStore } from '@/features/scribe/scribe-store'
import type { TranscriptEntry } from '@/features/scribe/types'
import { LiveClassMode } from '@/features/live-class/LiveClassMode'

const PLAN_ID = 'preview-lesson'

/** The plan the teacher is actually teaching, so the live view is not an empty state. */
const MOCK_PLAN = {
  id: PLAN_ID,
  title: 'Graphing linear functions',
  subject: 'Mathematics',
  gradeLevel: 'Grade 9',
  objectives: [
    'Read the slope and y-intercept straight off y = mx + b',
    'Graph a linear function from its equation',
    'Explain what changing m and b does to the line',
  ],
  // Strings, not objects: the plan rail renders list items through SummaryContent,
  // which JSON.stringify()s anything that is not already a string.
  activities: [
    'Recap the general form y = mx + b with the class · 8 min',
    'Worked example: build the graph of y = 2x − 3 on the board · 18 min',
    'Paired practice: graph three functions from the 4.2 set · 12 min',
  ],
  homework: 'Section 4.2, problems 1–8. Bring one question you could not finish.',
}

/**
 * DEV-ONLY ClassScribe / Live Class harness (Phase 8). Seeds the scribe store
 * into a chosen lifecycle phase and renders the real live mode so the Daylight
 * redesign (calm recording state, flowing transcript, coral AI summaries,
 * connection pill, mobile one-hand controls) can be screenshotted without a
 * backend, auth, or microphone. The seed runs on both server and client so the
 * SSR HTML already paints the seeded state. No socket/audio starts — the
 * controller only records once the teacher confirms consent. 404s in prod.
 */

const MOCK_TRANSCRIPT: TranscriptEntry[] = [
  { sequence: 0, text: 'Good morning. Last lesson we stopped at linear equations.', isFinal: true, startMs: 4000, endMs: 9000, speakerLabel: 'Teacher' },
  { sequence: 1, text: 'Who can remind us — what is the general form of a linear function?', isFinal: true, startMs: 12000, endMs: 16000, speakerLabel: 'Teacher' },
  { sequence: 2, text: 'y equals m times x plus b.', isFinal: true, startMs: 18000, endMs: 21000, speakerLabel: 'Student' },
  { sequence: 3, text: 'Exactly. m is the slope, and b is where the line crosses the y-axis.', isFinal: true, startMs: 22000, endMs: 28000, speakerLabel: 'Teacher' },
  { sequence: 4, text: 'Let us graph y = 2x − 3 together on the board.', isFinal: true, startMs: 31000, endMs: 36000, speakerLabel: 'Teacher' },
  { sequence: 5, text: 'So we start at minus three: two squares up, one square to the right…', isFinal: false, startMs: 39000, endMs: 43000, speakerLabel: 'Teacher' },
]

const MOCK_SUMMARIES: ScribeSummaries = {
  teacher: {
    id: 'sum-teacher',
    sessionId: 'preview',
    audience: 'teacher',
    modelUsed: 'preview',
    promptVersion: 'preview',
    createdAt: '2026-06-06T09:00:00.000Z',
    content: {
      overview:
        'A 40-minute lesson on graphing linear functions. Participation was high, and most of the class now handles the y = mx + b form confidently.',
      keyMoments: [
        'Recalled the general form of a linear function (y = mx + b) with the class',
        'Graphed y = 2x − 3 together, step by step, on the board',
        'Separated slope from y-intercept across two worked examples',
      ],
      followUp: [
        'Re-explain the x-intercept to the back row — they hesitated',
        'Collect the 4.2 exercise set at the start of the next lesson',
      ],
    },
  },
  student: {
    id: 'sum-student',
    sessionId: 'preview',
    audience: 'student',
    modelUsed: 'preview',
    promptVersion: 'preview',
    createdAt: '2026-06-06T09:00:00.000Z',
    content:
      '## What we learned today\n\nWe covered **linear equations** and how to graph them.\n\n### Key ideas\n- The **slope** tells you how steep the line is\n- The **y-intercept** is where the line crosses the y-axis\n\n### To practise\n1. Solve problems 1–8 in section 4.2\n2. Bring one question you did not understand to the next lesson',
  },
}

function buildState(phase: string): Partial<ReturnType<typeof useScribeStore.getState>> {
  switch (phase) {
    case 'recording':
      // No sessionId here: it would activate the real /scribe socket (which has
      // no backend in the preview) and flip the seeded "Connected" state to
      // "Connecting". Omitting it keeps the steady connected state on screen.
      return {
        phase: 'recording',
        connection: 'live',
        startedAt: Date.now() - 187_000,
        transcript: MOCK_TRANSCRIPT,
      }
    case 'processing':
      return { phase: 'processing', sessionId: 'preview' }
    case 'complete':
      return {
        phase: 'complete',
        sessionId: 'preview',
        summaries: MOCK_SUMMARIES,
        audioUrl: 'https://example.com/preview.webm',
      }
    case 'consent':
      return { phase: 'consent' }
    default:
      return { phase: 'idle' }
  }
}

export function PreviewLiveClassClient({ phase }: { phase: string }) {
  // Seed once, before LiveClassMode first reads the store — on both server and
  // client so the SSR HTML already paints the seeded state.
  useState(() => {
    useScribeStore.getState().reset()
    useScribeStore.setState(buildState(phase))
    return phase
  })

  // A local client seeded with the lesson plan: `useLessonPlan` would otherwise
  // fire a (backend-less) fetch and the plan rail would render its empty state.
  const [client] = useState(() => {
    const qc = new QueryClient({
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
    qc.setQueryData(qk.lessons.detail(PLAN_ID), MOCK_PLAN)
    return qc
  })

  return (
    <div className="min-h-screen bg-background">
      <QueryClientProvider client={client}>
        <ScribeProvider>
          <LiveClassMode lessonParam={PLAN_ID} />
          {phase === 'consent' ? <ClassScribeWidget /> : null}
        </ScribeProvider>
      </QueryClientProvider>
    </div>
  )
}
