import {
  AudioLines,
  Bell,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  CircleHelp,
  ClipboardCheck,
  ClipboardPlus,
  FilePlus2,
  FileText,
  Folder,
  FolderPlus,
  House,
  MessageSquareText,
  Palette,
  Plug,
  Presentation,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { isFeatureEnabled } from '@/config/feature-flags'
import { routes } from '@/lib/routes'

/**
 * The top-bar search's rules, kept free of React so they can be tested on
 * their own: how text is compared, what the fixed catalogue holds, and how
 * hits are ranked.
 */

export type SearchGroupKey = 'classes' | 'students' | 'materials' | 'pages' | 'actions'

export interface SearchItem {
  /** Unique across groups; it also names the option's element. */
  id: string
  group: SearchGroupKey
  label: string
  detail?: string | undefined
  href: string
  icon: LucideIcon
  /** People get their initials on the plate instead of an icon. */
  initials?: string | undefined
}

/** How many of each group a result list shows. */
export const LIMITS: Record<SearchGroupKey, number> = {
  classes: 5,
  students: 5,
  materials: 5,
  pages: 5,
  actions: 4,
}

/** Students and materials are searched on the server from this many letters. */
export const SERVER_MIN = 2

// Uzbek writes o‘ and g‘ with half a dozen look-alike apostrophes, and classes
// are named "9-A". Dropping these (rather than spacing them) lets "oquvchi"
// find "O‘quvchilar" and "9a" find "9-A".
const DROPPED = /[ʻʼ‘’`´'‐‑–—-]/g

/** Lower case, no accents, no apostrophes or hyphens, single spaces. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(DROPPED, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * How well `query` matches the fields, 0 for not at all. Every word of the
 * query must appear somewhere. A hit at the very start (the label comes first)
 * beats one at the start of any word, which beats one inside a word.
 */
export function matchScore(query: string, fields: readonly (string | null | undefined)[]): number {
  const words = normalize(query).split(' ').filter(Boolean)
  const first = words[0]
  if (!first) return 0
  const haystack = normalize(fields.filter(Boolean).join(' '))
  if (!words.every((word) => haystack.includes(word))) return 0
  if (haystack.startsWith(first)) return 3
  if (haystack.split(' ').some((part) => part.startsWith(first))) return 2
  return 1
}

/** The matches, best first; equal scores keep their original order. */
export function rank<T>(
  items: readonly T[],
  query: string,
  fields: (item: T) => readonly (string | null | undefined)[],
): T[] {
  return items
    .map((item, index) => ({ item, index, score: matchScore(query, fields(item)) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.item)
}

/** "5-A" before "10-A", the way a school lists its classes. */
export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
}

export interface CatalogEntry {
  /** Message key: under `nav` for pages, `nav.search.actions` for actions. */
  key: string
  href: string
  icon: LucideIcon
  /** Settings tabs show "Settings" as their second line. */
  inSettings?: boolean | undefined
}

/** Every page the rail lists, then Settings with its tabs, then Help. */
export const PAGES: readonly CatalogEntry[] = [
  { key: 'dashboard', href: routes.today(), icon: House },
  { key: 'calendar', href: routes.week(), icon: CalendarDays },
  { key: 'lessonCopilot', href: routes.library({ type: 'lesson' }), icon: FileText },
  { key: 'resources', href: routes.library({ type: 'handout' }), icon: Folder },
  { key: 'presentations', href: routes.library({ type: 'slides' }), icon: Presentation },
  { key: 'assessments', href: routes.library({ type: 'quiz' }), icon: ClipboardCheck },
  { key: 'library', href: routes.library(), icon: BookOpen },
  { key: 'classScribe', href: routes.live(), icon: AudioLines },
  ...(isFeatureEnabled('community')
    ? [{ key: 'community', href: '/community', icon: MessageSquareText }]
    : []),
  { key: 'classrooms', href: routes.classes(), icon: Users },
  { key: 'settings', href: routes.settings('profile'), icon: Settings },
  { key: 'profile', href: routes.settings('profile'), icon: UserRound, inSettings: true },
  { key: 'appearance', href: routes.settings('preferences'), icon: Palette, inSettings: true },
  { key: 'notifications', href: routes.settings('notifications'), icon: Bell, inSettings: true },
  { key: 'security', href: routes.settings('security'), icon: ShieldCheck, inSettings: true },
  { key: 'integrations', href: routes.settings('integrations'), icon: Plug, inSettings: true },
  { key: 'help', href: '/contact', icon: CircleHelp },
]

/**
 * Things to start. The first four are Today's quick actions, in the same
 * order, and are what an empty search suggests; the rest turn up when typed.
 */
export const ACTIONS: readonly CatalogEntry[] = [
  { key: 'lesson', href: routes.create({ kind: 'lesson' }), icon: FilePlus2 },
  { key: 'material', href: routes.create({ kind: 'handout' }), icon: FolderPlus },
  { key: 'grades', href: routes.classes(), icon: ChartNoAxesColumnIncreasing },
  { key: 'record', href: routes.live(), icon: AudioLines },
  { key: 'quiz', href: routes.create({ kind: 'quiz' }), icon: ClipboardPlus },
  { key: 'presentation', href: routes.create({ kind: 'slides' }), icon: Presentation },
]
export const SUGGESTED_ACTIONS = 4

export const MATERIAL_TYPES = ['LESSON_PLAN', 'RESOURCE', 'PRESENTATION', 'QUIZ'] as const
export type MaterialType = (typeof MATERIAL_TYPES)[number]

export function isMaterialType(type: string): type is MaterialType {
  return (MATERIAL_TYPES as readonly string[]).includes(type)
}

/** The rail's icon for each kind of material, so a hit looks like its section. */
export const MATERIAL_ICONS: Record<MaterialType, LucideIcon> = {
  LESSON_PLAN: FileText,
  RESOURCE: Folder,
  PRESENTATION: Presentation,
  QUIZ: ClipboardCheck,
}
