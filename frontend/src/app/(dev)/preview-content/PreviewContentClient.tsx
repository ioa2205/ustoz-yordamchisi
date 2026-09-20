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

const STREAM_PREVIEW = `Lesson — Photosynthesis: how plants make their own food

Objectives
• Explain how chlorophyll captures light energy
• Identify the inputs (carbon dioxide, water, light) and the outputs
  (glucose, oxygen) of the reaction

Hook (5 minutes)
Ask the class where a tree's weight comes from. Most will say "the
soil" — almost all of it actually comes out of the air`

const MOCK_LESSON = {
  id: 'preview-lesson',
  title: 'Photosynthesis: how plants make their own food',
  subject: 'Biology',
  gradeLevel: 'Grade 7',
  language: 'en',
  objectives: [
    'Explain the role of chlorophyll in capturing light energy',
    'Identify the inputs and outputs of the photosynthesis reaction',
    'Trace sunlight through a food chain as stored chemical energy',
  ],
  materials: [
    'Freshly picked leaf samples, one per pair',
    'Iodine solution and droppers',
    'Projector slides and the printed equation cards',
  ],
  activities: [
    {
      title: 'Hook: where does a tree’s weight come from?',
      description:
        'Five-minute think-pair-share designed to surface the "it comes from the soil" misconception before any explanation is given.',
      durationMinutes: 5,
    },
    {
      title: 'Demonstration: testing a leaf for starch',
      description:
        'Walk through the iodine starch test step by step, then draw out why the colour change is evidence that photosynthesis happened.',
      durationMinutes: 20,
    },
    {
      title: 'Group work: building the equation',
      description:
        'Groups assemble the word equation from cards, then balance the symbol equation together on the board.',
      durationMinutes: 15,
    },
  ],
  homework:
    'In one short paragraph, explain why leaves are green. Use the words chlorophyll, sunlight and energy.',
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
    {
      title: 'The Water Cycle',
      bullets: ['How water moves around the planet', 'Grade 6 · Geography · 45 minutes'],
      notes: 'Open by asking who has seen mist on a cold morning. That is condensation they have already met.',
    },
    {
      title: 'Evaporation',
      bullets: [
        'The sun heats water in oceans, rivers and lakes',
        'Liquid water turns into invisible water vapour',
        'The vapour rises into the atmosphere',
      ],
      notes: 'Point out that evaporation happens at every temperature — boiling is not required.',
    },
    {
      title: 'Condensation',
      bullets: [
        'Vapour cools as it rises higher',
        'It turns back into tiny liquid droplets',
        'Millions of droplets gather into a cloud',
      ],
      notes: 'The classroom window on a cold day is the cheapest demonstration available.',
    },
    {
      title: 'Precipitation and collection',
      bullets: [
        'Droplets merge until they are too heavy to stay aloft',
        'Water falls as rain, snow or hail',
        'It collects in rivers and aquifers, and the cycle repeats',
      ],
      notes: 'Link back to the Amu Darya and the Aral Sea — the cycle is local, not an abstraction.',
    },
    {
      title: 'Check your understanding',
      bullets: [
        'Where does the energy that drives the cycle come from?',
        'Name the change of state at each stage',
        'Why is the total amount of water on Earth constant?',
      ],
      notes: 'Three-minute exit ticket. Collect before the bell.',
    },
  ],
  tags: ['geography', 'weather', 'water'],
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
        error: { code: 'AI_UNAVAILABLE', message: 'The model was briefly unavailable. Try again.' },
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
