import { createFormatter, type DateTimeFormatOptions } from 'next-intl'

// Uzbek (Latin) names as CLDR has them — what Node's full ICU prints.
const UZ_WEEKDAYS = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba']
const UZ_MONTHS = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentabr',
  'oktabr',
  'noyabr',
  'dekabr',
]

const localTimeZone = new Intl.DateTimeFormat().resolvedOptions().timeZone
const formatters = new Map<string, ReturnType<typeof createFormatter>>()

export function formatDate(date: Date, locale: string, options: DateTimeFormatOptions): string {
  // Small-ICU browsers can render Uzbek dateStyle values as "M11". Resolve
  // the calendar parts in the requested zone and reuse the Uzbek month names.
  if (isUzbek(locale) && (options.dateStyle === 'medium' || options.dateStyle === 'long')) {
    const parts = new Intl.DateTimeFormat('en', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone: options.timeZone ?? localTimeZone,
    }).formatToParts(date)
    const day = parts.find((part) => part.type === 'day')?.value
    const month = UZ_MONTHS[Number(parts.find((part) => part.type === 'month')?.value) - 1]
    const year = parts.find((part) => part.type === 'year')?.value
    if (day && month && year) {
      return `${day}-${options.dateStyle === 'medium' ? month.slice(0, 3) : month}, ${year}`
    }
  }
  let formatter = formatters.get(locale)
  if (!formatter) {
    formatter = createFormatter({ locale, timeZone: localTimeZone })
    formatters.set(locale, formatter)
  }
  return formatter.dateTime(date, options)
}

/**
 * "payshanba, 10-sentabr" / "четверг, 10 сентября" / "Thursday, September 10",
 * in the date's local timezone.
 *
 * Uzbek is spelled out here rather than left to `Intl`: browsers ship trimmed
 * locale data, and one without Uzbek silently falls back to a raw pattern
 * ("M09 10, Thu"). Writing it out also makes server and browser agree to the
 * character, so a date rendered on both never trips hydration.
 */
export function formatLongDate(date: Date, locale: string): string {
  if (isUzbek(locale)) {
    return `${UZ_WEEKDAYS[date.getDay()]}, ${date.getDate()}-${UZ_MONTHS[date.getMonth()]}`
  }
  return formatDate(date, locale, { weekday: 'long', day: 'numeric', month: 'long' })
}

/** "10-sentabr" / "10 сентября" / "September 10" — for the same reasons as above. */
export function formatDayMonth(date: Date, locale: string): string {
  if (isUzbek(locale)) return `${date.getDate()}-${UZ_MONTHS[date.getMonth()]}`
  return formatDate(date, locale, { day: 'numeric', month: 'long' })
}

function isUzbek(locale: string): boolean {
  return locale === 'uz' || locale.startsWith('uz-')
}

/** "payshanba" / "четверг" / "Thursday". */
export function formatWeekday(date: Date, locale: string): string {
  if (isUzbek(locale)) return UZ_WEEKDAYS[date.getDay()]!
  return formatDate(date, locale, { weekday: 'long' })
}

/** "09:00" — the school day runs on a 24-hour clock in every locale here. */
export function formatTime(date: Date, locale: string): string {
  return formatDate(date, locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
}

/** Whole calendar days from `now` to `date` in local time (0 today, 1 tomorrow, -1 yesterday). */
export function daysFromToday(date: Date, now: Date = new Date()): number {
  const a = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((a.getTime() - b.getTime()) / 86_400_000)
}

/** "yanvar" … for a month index; Uzbek spelled out, others from Intl. */
export function formatMonth(date: Date, locale: string, withYear = false): string {
  if (isUzbek(locale)) {
    const month = UZ_MONTHS[date.getMonth()]!
    return withYear ? `${month} ${date.getFullYear()}` : month
  }
  return formatDate(date, locale, withYear ? { month: 'long', year: 'numeric' } : { month: 'long' })
}
