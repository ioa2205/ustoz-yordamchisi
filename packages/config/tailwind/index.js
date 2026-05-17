/**
 * Shared Tailwind 4 preset.
 *
 * Tailwind 4 is CSS-first: the actual tokens live in `tokens.css` and are
 * loaded via `@import` from each app's globals stylesheet. This file is kept
 * as a thin JS preset so consumers can opt into a single import surface and
 * so JS-level config (content globs, plugins) has a home if we add any later.
 */
export default {
  content: [
    './src/**/*.{ts,tsx,js,jsx,mdx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
