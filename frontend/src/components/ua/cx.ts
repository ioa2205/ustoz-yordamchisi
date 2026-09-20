/** Joins class names, dropping falsy parts. Server-safe (no client deps). */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
