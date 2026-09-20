/**
 * Server-safe class joiner.
 *
 * The shared `cn` from `@app/ui` lives behind a `'use client'` barrel, so
 * *calling* it from a React Server Component throws ("Attempted to call cn()
 * from the server but cn is on the client"). `tailwind-merge`/`clsx` aren't
 * dependencies of the frontend package either, so server components use this
 * tiny dependency-free join instead.
 *
 * It does NOT de-duplicate conflicting Tailwind utilities, so callers must
 * avoid passing classes that fight a component's base (e.g. two `bg-*` or two
 * `rounded-*`). Components that are already `'use client'` keep using `cn`.
 *
 * Note this only restricts *calling* client functions. Rendering a client
 * *component* (`<Eyebrow />`) from a server component is fine.
 */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
