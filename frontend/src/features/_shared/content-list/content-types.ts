import { ClipboardCheck, FileText, Folder, Presentation, type LucideIcon } from 'lucide-react'
import type { PlateKind } from '@/components/ua/bits'

export type ContentType = 'LESSON_PLAN' | 'RESOURCE' | 'PRESENTATION' | 'QUIZ'

/**
 * One look per kind of work, everywhere it appears (library, lists, search):
 * the rail's icon on the kind's soft plate.
 */
export const CONTENT_TYPES: Record<
  ContentType,
  { kind: PlateKind; icon: LucideIcon; base: string; newHref: string }
> = {
  LESSON_PLAN: { kind: 'lesson', icon: FileText, base: '/lessons', newHref: '/lessons/new' },
  RESOURCE: { kind: 'resource', icon: Folder, base: '/resources', newHref: '/resources/new' },
  PRESENTATION: { kind: 'presentation', icon: Presentation, base: '/presentations', newHref: '/presentations/new' },
  QUIZ: { kind: 'quiz', icon: ClipboardCheck, base: '/quizzes', newHref: '/quizzes/new' },
}

export const CONTENT_TYPE_ORDER: ContentType[] = ['LESSON_PLAN', 'RESOURCE', 'PRESENTATION', 'QUIZ']

/** Grades a school teaches; content stores the bare number ("7"). */
export const GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'] as const
