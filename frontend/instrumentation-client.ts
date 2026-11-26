import { loadBrowserSentry } from './src/lib/observability/browser-sentry'

void loadBrowserSentry()

export function onRouterTransitionStart(
  ...args: Parameters<typeof import('@sentry/nextjs').captureRouterTransitionStart>
) {
  void loadBrowserSentry()?.then((sentry) => sentry?.captureRouterTransitionStart(...args))
}
