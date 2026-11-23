import { describe, it, expect } from 'vitest'
import { safeNext } from '@/lib/safe-next'

describe('safeNext', () => {
  it('allows root-relative same-origin paths', () => {
    expect(safeNext('/app')).toBe('/app')
    expect(safeNext('/app/settings/security')).toBe('/app/settings/security')
    expect(safeNext('/forgot-password')).toBe('/forgot-password')
    expect(safeNext('/app/classes/abc-123?tab=roster')).toBe('/app/classes/abc-123?tab=roster')
  })

  it('falls back when empty/missing', () => {
    expect(safeNext(null)).toBe('/app')
    expect(safeNext(undefined)).toBe('/app')
    expect(safeNext('')).toBe('/app')
  })

  it('blocks absolute and scheme-relative URLs (open-redirect vectors)', () => {
    expect(safeNext('https://evil.com')).toBe('/app')
    expect(safeNext('http://evil.com')).toBe('/app')
    expect(safeNext('//evil.com')).toBe('/app')
    expect(safeNext('/\\evil.com')).toBe('/app')
    expect(safeNext('javascript:alert(1)')).toBe('/app')
    expect(safeNext('mailto:a@b.com')).toBe('/app')
  })

  it('blocks values that do not start with a slash', () => {
    expect(safeNext('dashboard')).toBe('/app')
    expect(safeNext('evil.com/path')).toBe('/app')
  })

  it('blocks values containing whitespace/control chars', () => {
    expect(safeNext('/foo bar')).toBe('/app')
    expect(safeNext('/foo\nbar')).toBe('/app')
    expect(safeNext('/\thttps://evil.com')).toBe('/app')
  })

  it('honors a custom fallback', () => {
    expect(safeNext('https://evil.com', '/login')).toBe('/login')
  })
})
