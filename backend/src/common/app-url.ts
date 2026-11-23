/**
 * Join a frontend origin/base URL and an application path into an absolute URL.
 * Trims trailing slashes from `base` and guarantees `path` begins with exactly
 * one `/`.
 */
export function appUrl(base: string, path: string): string {
  const cleanBase = base.trim().replace(/\/+$/, '')
  const cleanPath = `/${path.replace(/^\/+/, '')}`
  return `${cleanBase}${cleanPath}`
}
