import { describe, it, expect } from 'vitest'
import { safeNext } from '@/lib/safe-next'

describe('safeNext', () => {
  it('allows root-relative same-origin paths', () => {
    expect(safeNext('/dashboard')).toBe('/dashboard')
    expect(safeNext('/settings/security')).toBe('/settings/security')
    expect(safeNext('/forgot-password')).toBe('/forgot-password')
    expect(safeNext('/classrooms/abc-123?tab=roster')).toBe('/classrooms/abc-123?tab=roster')
  })

  it('falls back when empty/missing', () => {
    expect(safeNext(null)).toBe('/dashboard')
    expect(safeNext(undefined)).toBe('/dashboard')
    expect(safeNext('')).toBe('/dashboard')
  })

  it('blocks absolute and scheme-relative URLs (open-redirect vectors)', () => {
    expect(safeNext('https://evil.com')).toBe('/dashboard')
    expect(safeNext('http://evil.com')).toBe('/dashboard')
    expect(safeNext('//evil.com')).toBe('/dashboard')
    expect(safeNext('/\\evil.com')).toBe('/dashboard')
    expect(safeNext('javascript:alert(1)')).toBe('/dashboard')
    expect(safeNext('mailto:a@b.com')).toBe('/dashboard')
  })

  it('blocks values that do not start with a slash', () => {
    expect(safeNext('dashboard')).toBe('/dashboard')
    expect(safeNext('evil.com/path')).toBe('/dashboard')
  })

  it('blocks values containing whitespace/control chars', () => {
    expect(safeNext('/foo bar')).toBe('/dashboard')
    expect(safeNext('/foo\nbar')).toBe('/dashboard')
    expect(safeNext('/\thttps://evil.com')).toBe('/dashboard')
  })

  it('honors a custom fallback', () => {
    expect(safeNext('https://evil.com', '/login')).toBe('/login')
  })
})
