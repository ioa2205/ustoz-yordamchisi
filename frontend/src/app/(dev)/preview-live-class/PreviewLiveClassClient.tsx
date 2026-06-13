'use client'

import { useState } from 'react'
import type { ScribeSummaries } from '@app/types'
import { ScribeProvider } from '@/features/scribe/ScribeProvider'
import { ClassScribeWidget } from '@/features/scribe/ClassScribeWidget'
import { useScribeStore } from '@/features/scribe/scribe-store'
import type { TranscriptEntry } from '@/features/scribe/types'
import { LiveClassMode } from '@/features/live-class/LiveClassMode'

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
  { sequence: 0, text: "Good morning everyone, let's pick up where we left off with linear equations.", isFinal: true, startMs: 4000, endMs: 9000, speakerLabel: 'Teacher' },
  { sequence: 1, text: 'Can someone remind us what the slope-intercept form looks like?', isFinal: true, startMs: 12000, endMs: 16000, speakerLabel: 'Teacher' },
  { sequence: 2, text: "It's y equals m x plus b.", isFinal: true, startMs: 18000, endMs: 21000, speakerLabel: 'Student' },
  { sequence: 3, text: 'Exactly. The m is the slope, and b is where the line crosses the y-axis.', isFinal: true, startMs: 22000, endMs: 28000, speakerLabel: 'Teacher' },
  { sequence: 4, text: "Let's graph y equals two x minus three together on the board.", isFinal: true, startMs: 31000, endMs: 36000, speakerLabel: 'Teacher' },
  { sequence: 5, text: 'So we start at minus three and go up two, over one…', isFinal: false, startMs: 39000, endMs: 43000, speakerLabel: 'Teacher' },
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
        'A 40-minute lesson on graphing linear equations. Strong participation; most students grasped slope-intercept form.',
      keyMoments: [
        'Recalled slope-intercept form (y = mx + b) as a class',
        'Graphed y = 2x − 3 together step by step',
        'Identified slope vs. y-intercept with two worked examples',
      ],
      followUp: [
        'Re-explain x-intercepts to the back table — they hesitated',
        'Collect practice set 4.2 next class',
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
      '## What we learned today\n\nWe explored **linear equations** and how to graph them.\n\n### Key ideas\n- The **slope** tells you how steep the line is\n- The **y-intercept** is where the line crosses the y-axis\n\n### To practice\n1. Finish problems 1–8 in section 4.2\n2. Bring one question you got stuck on next class',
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
  return (
    <div className="min-h-screen bg-background">
      <ScribeProvider>
        <LiveClassMode lessonParam={null} />
        {phase === 'consent' ? <ClassScribeWidget /> : null}
      </ScribeProvider>
    </div>
  )
}
