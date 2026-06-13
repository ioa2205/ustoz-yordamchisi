'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { JobStatus } from '@app/types'
import { Eyebrow } from '@app/ui'
import { qk } from '@/lib/query/keys'
import { JobProgressCard } from '@/features/_shared/JobProgressCard'
import { LessonWizard } from '@/features/lessons/LessonWizard'
import { LessonEditor } from '@/features/lessons/LessonEditor'
import { PresentationEditor } from '@/features/presentations/PresentationEditor'

/**
 * DEV-ONLY Phase 4 harness. Mounts the real AI-creation surfaces — the streaming
 * generation canvas, a creation wizard, and a content editor — with mock data so
 * each can be screenshotted without a backend / auth / live AI job. The editor is
 * driven by seeding the TanStack Query cache: `staleTime` keeps the seeded detail
 * "fresh", so the editor renders the mock instead of firing a (failing) fetch.
 * Switch surfaces with `?surface=canvas|wizard|editor` (+ `?kind=presentation`).
 */

const STREAM_PREVIEW = `Lesson — Photosynthesis: how plants make food

Objectives
• Explain how chlorophyll captures light energy
• Identify the inputs (carbon dioxide, water, light) and the outputs
  (glucose, oxygen)

Warm-up (5 min)
Ask the class where a tree's mass comes from. Most will answer "the soil" —
the reveal that almost all of it is built from air`

const MOCK_LESSON = {
  id: 'preview-lesson',
  title: 'Photosynthesis — how plants make food',
  subject: 'Biology',
  gradeLevel: 'Grade 7',
  language: 'en',
  objectives: [
    'Explain the role of chlorophyll in capturing light',
    'Describe the inputs and outputs of photosynthesis',
    'Connect sunlight to the energy in a food chain',
  ],
  materials: ['Fresh leaf samples', 'Iodine solution', 'Projector + slides'],
  activities: [
    {
      title: 'Warm-up: where does a tree’s mass come from?',
      description:
        'A five-minute think-pair-share to surface the “it comes from the soil” misconception before the reveal.',
      durationMinutes: 5,
    },
    {
      title: 'Guided demo: testing a leaf for starch',
      description:
        'Walk through the iodine starch test, narrating each step and why the colour change tells us photosynthesis happened.',
      durationMinutes: 20,
    },
    {
      title: 'Group task: build the equation',
      description:
        'Teams assemble the word equation from cards, then balance the symbol equation together.',
      durationMinutes: 15,
    },
  ],
  homework:
    'Write a short paragraph explaining why leaves are green, using the words chlorophyll, sunlight and energy.',
  boardPlan: '6CO₂ + 6H₂O  →  C₆H₁₂O₆ + 6O₂\n(light + chlorophyll)',
  imageUrl: null,
  tags: ['biology', 'plants', 'energy'],
}

const MOCK_PRESENTATION = {
  id: 'preview-presentation',
  title: 'The Water Cycle',
  subject: 'Geography',
  gradeLevel: 'Grade 6',
  themeId: 'ocean' as const,
  slides: [
    { title: 'The Water Cycle', bullets: ['How water moves around our planet', 'Grade 6 · Geography'], notes: 'Set the scene — ask who has seen fog on a cold morning.' },
    { title: 'Evaporation', bullets: ['The sun heats water in oceans and lakes', 'Liquid water becomes water vapour', 'It rises into the air'], notes: '' },
    { title: 'Condensation', bullets: ['Vapour cools high in the sky', 'It turns back into tiny droplets', 'Droplets gather to form clouds'], notes: '' },
  ],
  tags: ['geography', 'weather'],
}

function CanvasSurface() {
  const states: Array<{ label: string; job: JobStatus; preview?: string }> = [
    { label: 'Thinking', job: { id: 'p', status: 'active', progress: 22 } },
    { label: 'Streaming', job: { id: 'p', status: 'active', progress: 64 }, preview: STREAM_PREVIEW },
    { label: 'Complete', job: { id: 'p', status: 'completed', progress: 100 } },
    {
      label: 'Failed',
      job: {
        id: 'p',
        status: 'failed',
        progress: 0,
        error: { code: 'AI_UNAVAILABLE', message: 'The model was briefly unavailable. Please try again.' },
      },
    },
  ]
  return (
    <div className="mx-auto w-full max-w-2xl space-y-8 px-page-x py-10">
      <div className="space-y-2">
        <Eyebrow rule>Generation canvas</Eyebrow>
        <h1 className="font-display text-3xl font-medium tracking-[-0.015em]">
          The streaming generation canvas
        </h1>
        <p className="text-muted-foreground">
          Coral is the AI accent. Each mood the canvas resolves — thinking, streaming, complete, failed.
        </p>
      </div>
      {states.map((s) => (
        <div key={s.label} className="space-y-2">
          <p className="font-mono text-[0.7rem] uppercase tracking-[0.24em] text-muted-foreground">
            {s.label}
          </p>
          <JobProgressCard job={s.job} previewText={s.preview ?? null} onRetry={() => {}} />
        </div>
      ))}
    </div>
  )
}

export function PreviewContentClient({
  surface,
  kind,
}: {
  surface: 'canvas' | 'wizard' | 'editor'
  kind: 'lesson' | 'presentation'
}) {
  const qc = useQueryClient()
  // Seed the detail cache before the editor's child query subscribes; staleTime
  // keeps it fresh so no (backend-less) refetch fires.
  useState(() => {
    qc.setQueryData(qk.lessons.detail('preview-lesson'), MOCK_LESSON)
    qc.setQueryData(qk.presentations.detail('preview-presentation'), MOCK_PRESENTATION)
    return null
  })

  return (
    <div className="min-h-screen bg-background">
      {surface === 'canvas' ? <CanvasSurface /> : null}
      {surface === 'wizard' ? <LessonWizard /> : null}
      {surface === 'editor' && kind === 'lesson' ? (
        <LessonEditor lessonId="preview-lesson" />
      ) : null}
      {surface === 'editor' && kind === 'presentation' ? (
        <PresentationEditor presentationId="preview-presentation" />
      ) : null}
    </div>
  )
}
