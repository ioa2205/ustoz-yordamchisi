/**
 * Structural marketing config. All user-facing strings live in
 * `messages/<locale>/marketing.json`; this module only holds the stable
 * keys, hrefs, and icon mappings the components iterate over. Keeping the
 * shape here (not in i18n) means a missing translation can never drop a card.
 */
import {
  BarChart3,
  BookOpenCheck,
  Mic,
  ShieldCheck,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react'

export type FeatureKey = 'copilot' | 'gradebook' | 'scribe'
export type TierKey = 'free' | 'pro' | 'school'

export interface FeatureMeta {
  key: FeatureKey
  icon: LucideIcon
  /** Tailwind accent classes for the icon tile. */
  tile: string
}

export const FEATURES: FeatureMeta[] = [
  { key: 'copilot', icon: Sparkles, tile: 'bg-accent-50 text-accent-700' },
  { key: 'gradebook', icon: BarChart3, tile: 'bg-success/10 text-success' },
  { key: 'scribe', icon: Mic, tile: 'bg-warning/10 text-warning' },
]

export const FEATURE_PAGE_ICONS: Record<FeatureKey, LucideIcon> = {
  copilot: Sparkles,
  gradebook: BarChart3,
  scribe: Mic,
}

export interface TierMeta {
  key: TierKey
  highlighted: boolean
  /** 'register' → /register; 'contact' → opens the sales modal. */
  ctaAction: 'register' | 'sales'
}

export const TIERS: TierMeta[] = [
  { key: 'free', highlighted: false, ctaAction: 'register' },
  { key: 'pro', highlighted: true, ctaAction: 'register' },
  { key: 'school', highlighted: false, ctaAction: 'sales' },
]

/** Number of bullet points authored per tier in marketing.json. */
export const TIER_FEATURE_KEYS = ['a', 'b', 'c', 'd'] as const

export const TESTIMONIAL_KEYS = ['t1', 't2', 't3'] as const
export const VALUE_KEYS = ['v1', 'v2', 'v3'] as const
export const TEAM_KEYS = ['m1', 'm2', 'm3'] as const
export const PRICING_FAQ_KEYS = ['q1', 'q2', 'q3'] as const

export const VALUE_ICONS: Record<(typeof VALUE_KEYS)[number], LucideIcon> = {
  v1: Users,
  v2: BookOpenCheck,
  v3: ShieldCheck,
}

/** Primary nav shown in the header and footer. */
export const MARKETING_NAV = [
  { key: 'features', href: '/features' },
  { key: 'pricing', href: '/pricing' },
  { key: 'about', href: '/about' },
  { key: 'contact', href: '/contact' },
] as const

export const FOOTER_COLUMNS = [
  { key: 'product', links: ['features', 'pricing', 'login', 'signup'] },
  { key: 'company', links: ['about', 'contact'] },
  { key: 'legal', links: ['privacy', 'terms'] },
] as const

/** href for each footer/nav link key. */
export const LINK_HREF: Record<string, string> = {
  features: '/features',
  pricing: '/pricing',
  about: '/about',
  contact: '/contact',
  login: '/login',
  signup: '/register',
  privacy: '/privacy',
  terms: '/terms',
}
