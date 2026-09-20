import {
  AudioLines,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  CircleHelp,
  ClipboardCheck,
  FileText,
  Folder,
  HandHeart,
  House,
  MessageSquareText,
  Presentation,
  Settings,
  Users,
} from 'lucide-react'
import type { FeatureFlag } from './feature-flags'

export type NavKey =
  | 'dashboard'
  | 'calendar'
  | 'lessonCopilot'
  | 'resources'
  | 'presentations'
  | 'assessments'
  | 'library'
  | 'classScribe'
  | 'community'
  | 'classrooms'
  | 'gradebook'
  | 'interventions'
  | 'settings'
  | 'help'

export interface NavigationItem {
  key: NavKey
  href: string
  icon: typeof House
  featureFlag?: FeatureFlag
}

export interface NavigationSection {
  key: 'daily' | 'prepare' | 'students'
  items: NavigationItem[]
}

/**
 * Grouped the way a teacher's day runs, straight off the navigation sheet in
 * the design system (concept 33): what is happening today, what to get ready,
 * and who it is for. Every route the app has is still listed — the sheet shows
 * four preparation entries, but slides and quizzes are real tools with their
 * own builders, and hiding them behind the library would make them harder to
 * find, not calmer.
 */
export const navigationSections: NavigationSection[] = [
  {
    key: 'daily',
    items: [
      { key: 'dashboard', href: '/dashboard', icon: House },
      { key: 'calendar', href: '/calendar', icon: CalendarDays },
    ],
  },
  {
    key: 'prepare',
    items: [
      { key: 'lessonCopilot', href: '/lessons', icon: FileText },
      { key: 'resources', href: '/resources', icon: Folder },
      { key: 'presentations', href: '/presentations', icon: Presentation },
      { key: 'assessments', href: '/quizzes', icon: ClipboardCheck },
      { key: 'library', href: '/library', icon: BookOpen },
      { key: 'classScribe', href: '/live-class', icon: AudioLines },
      // The /community page does not exist yet (only data hooks). Gated off via
      // the `community` feature flag so the link is hidden until the page ships;
      // flip the flag in config/feature-flags.ts to re-list it.
      { key: 'community', href: '/community', icon: MessageSquareText, featureFlag: 'community' },
    ],
  },
  {
    key: 'students',
    items: [
      { key: 'classrooms', href: '/classrooms', icon: Users },
      { key: 'gradebook', href: '/gradebook', icon: ChartNoAxesColumnIncreasing },
      { key: 'interventions', href: '/interventions', icon: HandHeart },
    ],
  },
]

export const settingsNavItem: NavigationItem = {
  key: 'settings',
  href: '/settings/profile',
  icon: Settings,
}

/** Help goes to the public contact page, which is where support requests land. */
export const helpNavItem: NavigationItem = {
  key: 'help',
  href: '/contact',
  icon: CircleHelp,
}

/**
 * Primary destinations surfaced as fixed tabs in the mobile bottom bar. The
 * rest live behind "More". Order = tab order, left→right. These are *references
 * into* `navigationSections` (resolved by `mobileTabItems` below) so the tab bar
 * can never drift from the rail, and feature-flag gating still applies.
 *
 * The sheet puts "Materials" in the fourth slot; the library is used here
 * because on a phone it is the one place that holds every kind of material.
 */
export const mobilePrimaryNavKeys: NavKey[] = ['dashboard', 'calendar', 'classrooms', 'library']

const allNavItems: NavigationItem[] = navigationSections.flatMap((section) => section.items)

/** The bottom-tab-bar items, resolved (and ordered) from `mobilePrimaryNavKeys`. */
export const mobileTabItems: NavigationItem[] = mobilePrimaryNavKeys
  .map((key) => allNavItems.find((item) => item.key === key))
  .filter((item): item is NavigationItem => Boolean(item))

/** `/classrooms/abc` is inside `/classrooms`; `/classroomsx` is not. */
export function isNavActive(pathname: string, href: string): boolean {
  if (href.startsWith('/settings')) return pathname.startsWith('/settings')
  return pathname === href || pathname.startsWith(`${href}/`)
}
