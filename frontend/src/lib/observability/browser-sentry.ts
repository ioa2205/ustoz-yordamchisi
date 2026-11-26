let browserSentry: Promise<typeof import('./sentry-browser-config') | null> | undefined

export function loadBrowserSentry() {
  if (typeof window === 'undefined' || !process.env.NEXT_PUBLIC_SENTRY_DSN) return

  browserSentry ??= import('./sentry-browser-config').catch(() => null)
  return browserSentry
}
