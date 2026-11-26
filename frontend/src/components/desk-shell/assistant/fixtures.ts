import type { LessonChatMessage } from '@app/types'
import { routes } from '@/lib/routes'
import { chipFor, type AssistantTarget } from './assistant-context'
import type { AssistantChatStatus, AssistantRefineState } from './AssistantPanel'

export type AssistantPreviewState = 'empty' | 'chat' | 'lesson' | 'proposal' | 'failed'

export interface AssistantPreviewFixture {
  activePath: string
  chip: { kind: AssistantTarget['kind']; title: string } | null
  withContext: boolean
  messages: LessonChatMessage[]
  pendingQuestion?: string | null | undefined
  status: AssistantChatStatus
  refineState: AssistantRefineState
  composer: string
}

const LESSON_TARGET = {
  kind: 'lesson',
  id: 'lesson-quadratics',
  title: 'Quadratic equations',
  text: 'Quadratic equations (Mathematics · 9-A · 45 min)',
} satisfies AssistantTarget

const GENERAL_CHAT: LessonChatMessage[] = [
  {
    role: 'user',
    content: 'How can I open tomorrow’s 9-A algebra lesson in 5 minutes without losing the slower group?',
  },
  {
    role: 'assistant',
    content: [
      'Start with a **two-step visual hook** on the board before naming the formula:',
      '',
      '1. Sketch a small garden rectangle whose area is 24 m² and ask pairs to guess two side pairs.',
      '2. Show one pair where the length is 2 m longer than the width, then write x(x + 2) = 24.',
      '',
      '- **Support tip:** Keep a worked multiplication table strip on the corner of the board for students still warming up.',
    ].join('\n'),
  },
]

const LESSON_CHAT: LessonChatMessage[] = [
  {
    role: 'user',
    content: 'Which example should I pause on if half the class misses the sign flip?',
  },
  {
    role: 'assistant',
    content: [
      'Pause right after the **factoring pair check** in activity 2:',
      '',
      '- Write x² - 5x + 6 = 0 beside x² + 5x + 6 = 0 and ask students which signs make the middle term negative while keeping the product positive.',
      '- Give pairs 60 seconds to test (x - 2)(x - 3) aloud before moving to individual practice.',
    ].join('\n'),
  },
]

export function getAssistantFixture(state: AssistantPreviewState): AssistantPreviewFixture {
  switch (state) {
    case 'empty':
      return {
        activePath: routes.today(),
        chip: null,
        withContext: true,
        messages: [],
        status: 'idle',
        refineState: { phase: 'idle' },
        composer: '',
      }

    case 'chat':
      return {
        activePath: routes.today(),
        chip: null,
        withContext: true,
        messages: GENERAL_CHAT,
        status: 'idle',
        refineState: { phase: 'idle' },
        composer: '',
      }

    case 'lesson':
      return {
        activePath: routes.doc('lesson', LESSON_TARGET.id),
        chip: chipFor(LESSON_TARGET),
        withContext: true,
        messages: LESSON_CHAT,
        status: 'idle',
        refineState: { phase: 'idle' },
        composer: '',
      }

    case 'proposal':
      return {
        activePath: routes.doc('lesson', LESSON_TARGET.id),
        chip: chipFor(LESSON_TARGET),
        withContext: true,
        messages: LESSON_CHAT,
        status: 'idle',
        refineState: {
          phase: 'proposal',
          instruction: 'Add a warm-up',
          applying: false,
          proposed: {
            durationMinutes: 45,
            objectives: [
              'Identify a, b, and c coefficients in standard quadratic equations',
              'Solve factorable quadratic equations using area models and zero-product property',
            ],
            activities: [
              {
                title: '5-minute area riddle warm-up',
                durationMinutes: 5,
                description: 'Pairs guess integer dimensions for a 24 m² garden plot.',
                interaction: 'group',
              },
              {
                title: 'Guided factoring walkthrough',
                durationMinutes: 15,
                description: 'Compare positive and negative middle-term signs on the board.',
                interaction: 'discussion',
              },
              {
                title: 'Tiered partner practice',
                durationMinutes: 20,
                description: 'Three core problems plus two extension equations.',
                interaction: 'individual',
              },
            ],
            homework: 'Complete exercises 1–4 on page 68; circle any equation where c is negative.',
          },
        },
        composer: '',
      }

    case 'failed':
      return {
        activePath: routes.doc('lesson', LESSON_TARGET.id),
        chip: chipFor(LESSON_TARGET),
        withContext: true,
        messages: LESSON_CHAT,
        status: 'failed',
        refineState: { phase: 'idle' },
        composer: 'Can you turn activity 3 into a quick exit ticket?',
      }
  }
}
