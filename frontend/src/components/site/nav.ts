/** Shared public navigation. */
export const SITE_NAV = [
  { key: 'product', href: '/product' },
  { key: 'schools', href: '/for-schools' },
  { key: 'pricing', href: '/pricing' },
] as const

export type SiteNavKey = (typeof SITE_NAV)[number]['key']

export const FOOTER_NAV = {
  product: [
    { key: 'product', href: '/product' },
    { key: 'pricing', href: '/pricing' },
    { key: 'schools', href: '/for-schools' },
  ],
  /* Log in and Start free live in the header on every page; repeating them
     here made the company column read as a second set of account actions. */
  company: [
    { key: 'contact', href: '/contact' },
  ],
  legal: [
    { key: 'privacy', href: '/privacy' },
    { key: 'terms', href: '/terms' },
  ],
} as const

export const LOCALE_LABELS = {
  uz: { long: "O‘zbekcha", short: 'UZ' },
  ru: { long: 'Русский', short: 'RU' },
  en: { long: 'English', short: 'EN' },
} as const
