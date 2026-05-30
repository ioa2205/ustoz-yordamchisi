import type { CSSProperties } from 'react'

/**
 * Admin theme accent — a calibrated red-orange, used ONLY inside the admin route
 * group. The public app never sees these values. We override the same
 * `--accent`/`--accent-*` CSS variables the shared UI primitives consume (set
 * app-wide by ThemeProvider), scoped to the admin shell's root element, so every
 * Button/Badge/etc. inside admin renders red without per-component overrides.
 *
 * Red signals permanent consequences (impersonate, delete): visual friction is
 * intentional (architecture trade-off).
 */
const adminAccentSteps: Record<string, string> = {
  '50': '12 100% 97%',
  '100': '11 100% 94%',
  '200': '11 96% 88%',
  '300': '12 95% 80%',
  '400': '13 92% 70%',
  '500': '14 90% 60%',
  '600': '15 85% 52%',
  '700': '15 80% 44%',
  '800': '15 75% 36%',
  '900': '15 70% 29%',
}

/** Inline style applied to the admin shell root to localize the red accent. */
export const adminAccentStyle: CSSProperties = {
  ...Object.fromEntries(
    Object.entries(adminAccentSteps).map(([step, hsl]) => [`--accent-${step}`, hsl]),
  ),
  // Solid accent fill pairs with white `--accent-foreground`. The 600 step
  // (#ef4343) only reaches 3.78:1 against white — below WCAG AA. The 700 step
  // (a deeper red-orange) clears 4.5:1 for button labels while keeping the
  // accent unmistakably red. Lighter steps remain available as `--accent-N`
  // for tints/hovers where text isn't placed directly on the fill.
  '--accent': adminAccentSteps['700'],
  // Spec token, kept for parity with architecture §14 (oklch red-orange).
  '--accent-admin': 'oklch(0.55 0.18 25)',
} as CSSProperties
