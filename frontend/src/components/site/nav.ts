/**
 * The public site's single source of truth for routes.
 *
 * The concept screenshots show the header nav changing shape page to page (the
 * about shot adds "Biz haqimizda", the contact shot adds "Bog'lanish"). A nav
 * that grows an item depending on where you are is disorienting, so the header
 * carries one fixed set and the footer carries the full map.
 */
export const SITE_NAV = [
  { key: 'product', href: '/product' },
  { key: 'schools', href: '/for-schools' },
  { key: 'pricing', href: '/pricing' },
  { key: 'about', href: '/about' },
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
    { key: 'about', href: '/about' },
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
