import type {
  LessonShape,
  PresentationShape,
  QuizShape,
  ResourceShape,
} from './parts/doc-helpers'
import type { DocClassroomOption } from './parts/DocDetails'

export type DocPreviewKind = 'lesson' | 'slides' | 'quiz' | 'handout'
export type DocPreviewState = 'default' | 'saving' | 'draft' | 'error'

export const FIXTURE_CLASSROOMS: DocClassroomOption[] = [
  { id: 'cls-9a', name: '9-A · Algebra' },
  { id: 'cls-9b', name: '9-B · Algebra' },
  { id: 'cls-10a', name: '10-A · Geometry' },
]

export const FIXTURE_LESSON: LessonShape = {
  id: 'preview-lesson-1',
  classroomId: 'cls-9a',
  title: 'Quadratic equations and the discriminant',
  subject: 'Mathematics',
  gradeLevel: '9',
  durationMinutes: 45,
  language: 'EN',
  objectives: [
    'Compute the discriminant b² − 4ac for any standard quadratic equation',
    'Predict whether an equation has zero, one, or two real solutions',
    'Apply the quadratic formula to factorable and non-factorable cases',
  ],
  materials: [
    'Mini-whiteboards and dry-erase markers (one per pair)',
    'Printed discriminant sorting cards',
    'Graphing projector slide',
  ],
  activities: [
    {
      title: 'Warm-up: Spot the pattern',
      description: 'Students compare three parabolas on the board and count x-intercepts.',
      durationMinutes: 5,
      interaction: 'discussion',
    },
    {
      title: 'Mini-lesson: Inside the square root',
      description: 'Derive why b² − 4ac decides the number of roots and work two examples.',
      durationMinutes: 15,
      interaction: 'lecture',
    },
    {
      title: 'Pair sort: Zero, one, or two?',
      description: 'Pairs classify 9 equations by discriminant sign before solving three of them.',
      durationMinutes: 20,
      interaction: 'group',
    },
    {
      title: 'Exit ticket',
      description: 'Two quick checks on predicting root counts without solving.',
      durationMinutes: 5,
      interaction: 'assessment',
    },
  ],
  homework: 'Workbook p. 48, exercises 1–6: calculate the discriminant and solve where real roots exist.',
  boardPlan: 'ax² + bx + c = 0\nΔ = b² − 4ac\nΔ > 0 → 2 roots · Δ = 0 → 1 root · Δ < 0 → no real roots',
  reviewedAt: '2026-11-24T09:00:00.000Z',
  createdAt: '2026-11-20T08:15:00.000Z',
  updatedAt: '2026-11-24T09:00:00.000Z',
}

export const FIXTURE_SLIDES: PresentationShape = {
  id: 'preview-slides-1',
  title: 'The Water Cycle',
  subject: 'Geography',
  gradeLevel: '6',
  language: 'EN',
  slides: [
    {
      title: 'The Water Cycle',
      bullets: ['How water moves across Earth', 'Grade 6 · Geography · 45 minutes'],
      notes: 'Ask students where morning dew on grass comes from before revealing the steps.',
    },
    {
      title: 'Evaporation',
      bullets: [
        'Sunlight warms oceans, rivers, and lakes',
        'Liquid water turns into invisible vapour',
        'Warm air carries the vapour upward',
      ],
      notes: 'Emphasize that evaporation happens below boiling point too.',
    },
    {
      title: 'Condensation & Precipitation',
      bullets: [
        'Rising vapour cools into tiny droplets',
        'Clouds form when droplets gather around dust',
        'Heavy droplets fall as rain, snow, or hail',
      ],
      notes: 'Connect to local rainfall in the Tashkent valley.',
    },
  ],
  createdAt: '2026-11-18T11:20:00.000Z',
  updatedAt: '2026-11-23T16:40:00.000Z',
}

export const FIXTURE_QUIZ: QuizShape = {
  id: 'preview-quiz-1',
  title: 'Linear equations checkpoint',
  subject: 'Algebra',
  gradeLevel: '8',
  language: 'UZ',
  questions: [
    {
      prompt: 'Solve for x: 3x − 7 = 14',
      type: 'MULTIPLE_CHOICE',
      choices: ['x = 5', 'x = 7', 'x = 21', 'x = 3'],
      answer: 'x = 7',
      points: 2,
      rationale: 'Add 7 to both sides to get 3x = 21, then divide by 3.',
    },
    {
      prompt: 'Two parallel lines in a plane always intersect at one point.',
      type: 'TRUE_FALSE',
      answer: false,
      points: 1,
      rationale: 'Parallel lines have the same slope and never intersect.',
    },
    {
      prompt: 'Write the slope of the line y = −4x + 9.',
      type: 'SHORT_ANSWER',
      answer: '-4',
      points: 2,
    },
  ],
  createdAt: '2026-11-19T10:00:00.000Z',
  updatedAt: '2026-11-22T14:10:00.000Z',
}

export const FIXTURE_HANDOUT: ResourceShape = {
  id: 'preview-handout-1',
  title: 'Mass and weight practice sheet',
  subject: 'Physics',
  gradeLevel: '7',
  language: 'RU',
  content: {
    kind: 'WORKSHEET',
    body: [
      '1. An astronaut has a mass of 70 kg on Earth. What is their mass on the Moon?',
      '',
      '2. Calculate the weight of a 12 kg backpack on Earth (g ≈ 9.8 N/kg).',
      '',
      '3. Explain in two sentences why mass stays constant while weight changes on different planets.',
    ].join('\n'),
    answerKey: '1. 70 kg (mass does not depend on gravity)\n2. W = 12 × 9.8 = 117.6 N\n3. Mass measures matter; weight is gravitational force.',
  },
  tags: ['physics', 'gravity', 'worksheet'],
  createdAt: '2026-11-17T07:45:00.000Z',
  updatedAt: '2026-11-24T12:30:00.000Z',
}
