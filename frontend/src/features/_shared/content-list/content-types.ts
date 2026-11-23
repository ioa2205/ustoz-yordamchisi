import { ClipboardCheck, FileText, Folder, Presentation, type LucideIcon } from 'lucide-react'
import type { PlateKind } from '@/components/ua/bits'
import { routes } from '@/lib/routes'

export type ContentType = 'LESSON_PLAN' | 'RESOURCE' | 'PRESENTATION' | 'QUIZ'

/**
 * One look per kind of work, everywhere it appears (library, lists, search):
 * the rail's icon on the kind's soft plate.
 */
export const CONTENT_TYPES: Record<
  ContentType,
  { kind: PlateKind; icon: LucideIcon; base: string; newHref: string }
> = {
  LESSON_PLAN: { kind: 'lesson', icon: FileText, base: routes.library({ type: 'lesson' }), newHref: routes.create({ kind: 'lesson' }) },
  RESOURCE: { kind: 'resource', icon: Folder, base: routes.library({ type: 'handout' }), newHref: routes.create({ kind: 'handout' }) },
  PRESENTATION: { kind: 'presentation', icon: Presentation, base: routes.library({ type: 'slides' }), newHref: routes.create({ kind: 'slides' }) },
  QUIZ: { kind: 'quiz', icon: ClipboardCheck, base: routes.library({ type: 'quiz' }), newHref: routes.create({ kind: 'quiz' }) },
}

export const CONTENT_TYPE_ORDER: ContentType[] = ['LESSON_PLAN', 'RESOURCE', 'PRESENTATION', 'QUIZ']

/** Grades a school teaches; content stores the bare number ("7"). */
export const GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'] as const
