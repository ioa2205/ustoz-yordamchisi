/**
 * Server-safe class joiner. The shared `cn` from `@app/ui` lives behind a
 * `'use client'` barrel and can't be called from React Server Components, and
 * `tailwind-merge`/`clsx` aren't dependencies of the frontend package — so the
 * marketing SERVER components use this tiny dependency-free join instead. It does
 * NOT de-duplicate conflicting Tailwind utilities, so callers must avoid passing
 * classes that fight a component's base (e.g. two `bg-*` or two `rounded-*`).
 * Client components ('use client') keep using `cn`.
 */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
