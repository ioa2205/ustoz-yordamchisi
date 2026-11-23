import { describe, expect, it } from 'vitest'
import { appUrl } from '../src/common/app-url.js'

describe('appUrl', () => {
  it('joins a base URL and a leading-slash path', () => {
    expect(appUrl('https://www.ustoz-yordamchisi.uz', '/app/week')).toBe(
      'https://www.ustoz-yordamchisi.uz/app/week',
    )
  })

  it('trims trailing slashes and whitespace from base', () => {
    expect(appUrl('  https://www.ustoz-yordamchisi.uz///  ', '/reset-password?token=abc')).toBe(
      'https://www.ustoz-yordamchisi.uz/reset-password?token=abc',
    )
  })

  it('ensures the path begins with exactly one slash', () => {
    expect(appUrl('http://localhost:3000', 'verify-email?token=xyz')).toBe(
      'http://localhost:3000/verify-email?token=xyz',
    )
    expect(appUrl('http://localhost:3000/', '///app/live/123')).toBe(
      'http://localhost:3000/app/live/123',
    )
  })

  it('handles root and empty paths cleanly', () => {
    expect(appUrl('http://localhost:3000/', '/')).toBe('http://localhost:3000/')
    expect(appUrl('http://localhost:3000/', '')).toBe('http://localhost:3000/')
  })
})
