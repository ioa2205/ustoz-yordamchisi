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
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(date)
}

/** "10-sentabr" / "10 сентября" / "September 10" — for the same reasons as above. */
export function formatDayMonth(date: Date, locale: string): string {
  if (isUzbek(locale)) return `${date.getDate()}-${UZ_MONTHS[date.getMonth()]}`
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(date)
}

function isUzbek(locale: string): boolean {
  return locale === 'uz' || locale.startsWith('uz-')
}

/** "payshanba" / "четверг" / "Thursday". */
export function formatWeekday(date: Date, locale: string): string {
  if (isUzbek(locale)) return UZ_WEEKDAYS[date.getDay()]!
  return new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(date)
}

/** "09:00" — the school day runs on a 24-hour clock in every locale here. */
export function formatTime(date: Date, locale: string): string {
  if (isUzbek(locale)) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  }
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date)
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
  return new Intl.DateTimeFormat(locale, withYear ? { month: 'long', year: 'numeric' } : { month: 'long' }).format(date)
}
