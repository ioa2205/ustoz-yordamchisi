import { describe, expect, it } from 'vitest'
import type { LessonChatMessage } from '@app/types'
import { lessonChatRequestSchema, type LessonPlanBody } from '@app/zod-schemas/ai'
import { updateLessonPlanSchema } from '@app/zod-schemas/library'
import {
  LIMITS,
  buildChatArgs,
  chipFor,
  extractProposedLesson,
  lessonToText,
  pickLessonSnapshot,
  targetKey,
  type AssistantTarget,
} from '@/components/desk-shell/assistant/assistant-context'

const lessonTarget: AssistantTarget = {
  kind: 'lesson',
  id: 'les-1',
  title: 'Quadratic equations',
  text: 'Quadratic equations (Mathematics · 9-A · 45 min)',
}

const recapTarget: AssistantTarget = {
  kind: 'recap',
  sessionId: 'ses-1',
  title: 'Period 2 Algebra',
  transcript: 'Teacher: Let us review standard form ax^2 + bx + c = 0.',
}

describe('targetKey & chipFor', () => {
  it('builds stable keys and chips for lesson and recap targets', () => {
    expect(targetKey(lessonTarget)).toBe('lesson:les-1')
    expect(targetKey(recapTarget)).toBe('recap:ses-1')

    expect(chipFor(null)).toBeNull()
    expect(chipFor(lessonTarget)).toEqual({ kind: 'lesson', title: 'Quadratic equations' })
    expect(chipFor(recapTarget)).toEqual({ kind: 'recap', title: 'Period 2 Algebra' })
  })
})

describe('buildChatArgs', () => {
  it('trims question to 4,000 chars and includes lessonContext up to 20,000 chars keeping the start', () => {
    const longLesson = `START_MARKER_${'a'.repeat(LIMITS.lesson + 500)}_END_MARKER`
    const longQuestion = `  ${'q'.repeat(LIMITS.question + 120)}  `

    const args = buildChatArgs({
      question: longQuestion,
      target: { ...lessonTarget, text: longLesson },
      withContext: true,
      history: [],
      language: 'uz',
    })

    expect(args.question).toHaveLength(LIMITS.question)
    expect(args.lessonContext).toHaveLength(LIMITS.lesson)
    expect(args.lessonContext?.startsWith('START_MARKER_')).toBe(true)
    expect(args.lessonContext?.endsWith('_END_MARKER')).toBe(false)
    expect(args.transcriptContext).toBeUndefined()
    expect('transcriptContext' in args).toBe(false)
    expect(args.language).toBe('uz')
    expect(() => lessonChatRequestSchema.parse(args)).not.toThrow()
  })

  it('truncates transcriptContext to 60,000 chars keeping the start for recap targets', () => {
    const longTranscript = `BEGIN_TRANSCRIPT_${'b'.repeat(LIMITS.transcript + 300)}_TAIL`

    const args = buildChatArgs({
      question: 'Summarize student questions',
      target: { ...recapTarget, transcript: longTranscript },
      withContext: true,
      history: [],
    })

    expect(args.transcriptContext).toHaveLength(LIMITS.transcript)
    expect(args.transcriptContext?.startsWith('BEGIN_TRANSCRIPT_')).toBe(true)
    expect(args.transcriptContext?.endsWith('_TAIL')).toBe(false)
    expect('lessonContext' in args).toBe(false)
    expect(() => lessonChatRequestSchema.parse(args)).not.toThrow()
  })

  it('omits both context fields when withContext is false or target is null', () => {
    const withoutChip = buildChatArgs({
      question: 'Give me an opener',
      target: lessonTarget,
      withContext: false,
      history: [],
    })
    expect('lessonContext' in withoutChip).toBe(false)
    expect('transcriptContext' in withoutChip).toBe(false)

    const noTarget = buildChatArgs({
      question: 'Give me an opener',
      target: null,
      withContext: true,
      history: [],
    })
    expect('lessonContext' in noTarget).toBe(false)
    expect('transcriptContext' in noTarget).toBe(false)
  })

  it('keeps only the last 20 non-empty history items', () => {
    const history: LessonChatMessage[] = Array.from({ length: 25 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Turn ${i + 1}`,
    }))

    const args = buildChatArgs({
      question: 'Follow up',
      target: null,
      withContext: false,
      history,
    })

    expect(args.history).toHaveLength(LIMITS.history)
    expect(args.history[0]?.content).toBe('Turn 6')
    expect(args.history.at(-1)?.content).toBe('Turn 25')
    expect(() => lessonChatRequestSchema.parse(args)).not.toThrow()
  })
})

describe('lessonToText', () => {
  it('formats title, objectives, activities with minutes, materials, homework and board plan', () => {
    const plan: LessonPlanBody & { title: string } = {
      title: 'Quadratic equations',
      subject: 'Mathematics',
      gradeLevel: '9-A',
      durationMinutes: 45,
      language: 'en',
      objectives: ['Factor trinomials', 'Verify roots by substitution'],
      materials: ['Grid whiteboard', 'Exit ticket cards'],
      activities: [
        {
          title: 'Area riddle warm-up',
          durationMinutes: 5,
          description: 'Pairs test side lengths for a 24 m^2 rectangle.',
          interaction: 'group',
        },
        {
          title: 'Factoring walkthrough',
          durationMinutes: 20,
          description: 'Work three board examples together.',
          interaction: 'lecture',
        },
      ],
      homework: 'Workbook p. 42 #1-6',
      boardPlan: 'ax^2 + bx + c = 0',
      assessment: null,
    }

    const text = lessonToText(plan)
    expect(text).toContain('Quadratic equations (Mathematics · 9-A · 45 min)')
    expect(text).toContain('Objectives:\n- Factor trinomials\n- Verify roots by substitution')
    expect(text).toContain('1. Area riddle warm-up (5 min): Pairs test side lengths')
    expect(text).toContain('2. Factoring walkthrough (20 min): Work three board examples together.')
    expect(text).toContain('Materials:\n- Grid whiteboard\n- Exit ticket cards')
    expect(text).toContain('Homework:\nWorkbook p. 42 #1-6')
    expect(text).toContain('Board plan:\nax^2 + bx + c = 0')
  })
})

describe('extractProposedLesson & pickLessonSnapshot', () => {
  it('returns null for stub job results and filters strict-schema fields for proposals & snapshots', () => {
    expect(extractProposedLesson({ feature: 'lesson-refine', requestId: 'r1', queuedOnly: true })).toBeNull()

    const proposed = extractProposedLesson({
      data: {
        title: 'Refined Quadratics',
        objectives: ['Solve by factoring', ''],
        activities: [{ title: 'Warm-up', durationMinutes: 5, description: 'Quick hook', interaction: 'group' }],
        homework: 'Page 68 #1-4',
        queuedOnly: true,
        id: 'should-strip',
      },
    })

    expect(proposed).toEqual({
      title: 'Refined Quadratics',
      objectives: ['Solve by factoring'],
      activities: [{ title: 'Warm-up', durationMinutes: 5, description: 'Quick hook', interaction: 'group' }],
      homework: 'Page 68 #1-4',
    })
    expect(() => updateLessonPlanSchema.parse(proposed)).not.toThrow()

    const snapshot = pickLessonSnapshot(
      {
        id: 'les-1',
        ownerId: 'usr-1',
        title: 'Original Quadratics',
        homework: 'Page 65',
        activities: [{ title: 'Intro', durationMinutes: 10, description: 'Notes' }],
        createdAt: '2026-01-01T00:00:00Z',
      },
      ['title', 'homework', 'activities'],
    )

    expect(snapshot).toEqual({
      title: 'Original Quadratics',
      homework: 'Page 65',
      activities: [{ title: 'Intro', durationMinutes: 10, description: 'Notes', interaction: 'other' }],
    })
    expect(() => updateLessonPlanSchema.parse(snapshot)).not.toThrow()
  })
})
