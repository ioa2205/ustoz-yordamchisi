import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  Library,
  MessageSquareText,
  Presentation,
  School,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react'
import type { FeatureFlag } from './feature-flags'

export type NavKey =
  | 'dashboard'
  | 'library'
  | 'calendar'
  | 'community'
  | 'lessonCopilot'
  | 'resources'
  | 'presentations'
  | 'assessments'
  | 'classScribe'
  | 'classrooms'
  | 'gradebook'
  | 'interventions'
  | 'settings'

export interface NavigationItem {
  key: NavKey
  href: string
  icon: typeof LayoutDashboard
  featureFlag?: FeatureFlag
}

export interface NavigationSection {
  key: 'workspace' | 'teaching' | 'students'
  items: NavigationItem[]
}

export const navigationSections: NavigationSection[] = [
  {
    key: 'workspace',
    items: [
      { key: 'dashboard', href: '/dashboard', icon: LayoutDashboard },
      { key: 'library', href: '/library', icon: Library },
      { key: 'calendar', href: '/calendar', icon: CalendarDays },
      // The /community page does not exist yet (only data hooks). Gated off via
      // the `community` feature flag so the link is hidden until the page ships;
      // flip the flag in config/feature-flags.ts to re-list it.
      { key: 'community', href: '/community', icon: MessageSquareText, featureFlag: 'community' },
    ],
  },
  {
    key: 'teaching',
    items: [
      { key: 'lessonCopilot', href: '/lessons', icon: Sparkles },
      { key: 'resources', href: '/resources', icon: BookOpen },
      { key: 'presentations', href: '/presentations', icon: Presentation },
      { key: 'assessments', href: '/quizzes', icon: ClipboardCheck },
      { key: 'classScribe', href: '/live-class', icon: GraduationCap },
    ],
  },
  {
    key: 'students',
    items: [
      { key: 'classrooms', href: '/classrooms', icon: School },
      { key: 'gradebook', href: '/gradebook', icon: ChartNoAxesColumnIncreasing },
      { key: 'interventions', href: '/interventions', icon: Users },
    ],
  },
]

export const settingsNavItem: NavigationItem = {
  key: 'settings',
  href: '/settings/profile',
  icon: Settings,
}
