/**
 * Static client-side feature flags.
 *
 * Navigation items (sidebar + command palette) may carry a `featureFlag`; an
 * item is hidden unless its flag resolves to `true` here. Kept deliberately
 * static for now — there is no client flag service — but the `isFeatureEnabled`
 * indirection means call sites won't change when flags later come from the
 * backend (e.g. seeded from `/users/me` or an admin flag endpoint).
 *
 * Default-deny: an item tagged with an unknown flag stays hidden, so a typo
 * fails closed rather than exposing an unfinished route.
 */
export const featureFlags = {
  // The /community page is not built yet (only data hooks exist in
  // features/community). Off → the sidebar/command-palette entries are hidden.
  // Flip to `true` once the page ships to re-list it everywhere at once.
  community: false,
} as const

export type FeatureFlag = keyof typeof featureFlags

/** Untagged items (no `featureFlag`) are always visible; unknown flags fail closed. */
export function isFeatureEnabled(flag: FeatureFlag | undefined): boolean {
  if (!flag) return true
  return featureFlags[flag] ?? false
}
