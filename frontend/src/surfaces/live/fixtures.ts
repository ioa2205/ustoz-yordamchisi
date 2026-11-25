import type { ScribeConnection, ScribePhase, TranscriptEntry } from '@/features/scribe/types'
import type { LiveScreen } from './LiveContent'
import type { LessonRow } from './parts/LessonPick'

export type LivePreviewState = 'pick' | 'recording' | 'paused' | 'processing'
export type RecapPreviewState = 'default' | 'pending' | 'no-class'
export type RecorderPreviewPhase = 'consent' | 'recording' | 'processing' | 'complete' | 'error'

/** A fixed clock so timers read the same on every screenshot: 12 min 34 s in. */
export const PREVIEW_STARTED_AT = 1_700_000_000_000
export const PREVIEW_NOW = PREVIEW_STARTED_AT + (12 * 60 + 34) * 1000

export const FIXTURE_LESSONS: LessonRow[] = [
  {
    id: 'e1',
    title: 'Quadratic equations',
    time: '09:30',
    classroomName: '9-A · Mathematics',
    lessonPlanId: 'l1',
    classroomId: 'c1',
  },
  {
    id: 'e2',
    title: 'Mass and weight',
    time: '11:10',
    classroomName: '7-B · Physics',
    lessonPlanId: null,
    classroomId: 'c2',
  },
  {
    id: 'e3',
    title: 'Parent meeting prep',
    time: '14:00',
    classroomName: null,
    lessonPlanId: null,
    classroomId: null,
  },
]

export const FIXTURE_TRANSCRIPT: TranscriptEntry[] = [
  { sequence: 1, startMs: 4_000, endMs: 12_000, speakerLabel: 'unknown', isFinal: true, text: 'Good morning, everyone. Today we look at quadratic equations and how the discriminant tells us the number of roots.' },
  { sequence: 2, startMs: 31_000, endMs: 39_000, speakerLabel: 'unknown', isFinal: true, text: 'Open your notebooks and write the general form: a x squared plus b x plus c equals zero.' },
  { sequence: 3, startMs: 72_000, endMs: 80_000, speakerLabel: 'unknown', isFinal: true, text: 'Who can tell me what happens when the discriminant is negative?' },
  { sequence: 4, startMs: 96_000, endMs: 101_000, speakerLabel: 'unknown', isFinal: true, text: 'Exactly, there are no real roots. Let’s check that with an example on the board.' },
  { sequence: 5, startMs: 143_000, endMs: 150_000, speakerLabel: 'unknown', isFinal: false, text: 'Now try the first two exercises in pairs, and I will come around to help' },
]

export interface LivePreviewSeed {
  screen: LiveScreen
  phase: ScribePhase
  lessons: LessonRow[]
  transcript: TranscriptEntry[]
  connection: ScribeConnection
  bookmarkCount: number
}

export function liveSeed(state: LivePreviewState): LivePreviewSeed {
  switch (state) {
    case 'pick':
      return { screen: 'pick', phase: 'idle', lessons: FIXTURE_LESSONS, transcript: [], connection: 'idle', bookmarkCount: 0 }
    case 'paused':
      return { screen: 'recording', phase: 'paused', lessons: [], transcript: FIXTURE_TRANSCRIPT.slice(0, 4), connection: 'live', bookmarkCount: 2 }
    case 'processing':
      return { screen: 'processing', phase: 'processing', lessons: [], transcript: [], connection: 'idle', bookmarkCount: 0 }
    default:
      return { screen: 'recording', phase: 'recording', lessons: [], transcript: FIXTURE_TRANSCRIPT, connection: 'live', bookmarkCount: 2 }
  }
}

export const FIXTURE_TEACHER_SUMMARY = [
  '**What happened**',
  '- You introduced the general form of a quadratic equation and the discriminant.',
  '- Students worked out when there are two, one or no real roots.',
  '- The class solved two exercises in pairs while you checked notebooks.',
  '',
  '**Worth a look**',
  '- Several students hesitated when the discriminant was negative.',
  '- Two pairs finished early and could take a harder task next time.',
].join('\n')

export const FIXTURE_STUDENT_SUMMARY = {
  keyIdeas: [
    'A quadratic equation looks like a x² + b x + c = 0.',
    'The discriminant D = b² − 4ac tells you how many real roots there are.',
  ],
  homework: 'Solve exercises 3 to 6 on page 48 and bring one question you could not solve.',
}
