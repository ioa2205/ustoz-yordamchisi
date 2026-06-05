import { describe, it, expect } from 'vitest'
import {
  redactUrl,
  scrubBreadcrumb,
  scrubEvent,
} from '@/lib/observability/sentry-scrub'

describe('redactUrl', () => {
  it('strips query strings (which can carry student names/emails)', () => {
    expect(redactUrl('https://api.test/api/v1/students?q=alice@example.com&limit=5')).toBe(
      'https://api.test/api/v1/students',
    )
    expect(redactUrl('/admin/users?q=secret')).toBe('/admin/users')
  })

  it('strips fragments and keeps clean paths', () => {
    expect(redactUrl('https://app/page#token=abc')).toBe('https://app/page')
    expect(redactUrl('https://app/page')).toBe('https://app/page')
  })

  it('passes through non-strings untouched', () => {
    expect(redactUrl(undefined)).toBeUndefined()
    expect(redactUrl(123)).toBe(123)
  })
})

describe('scrubBreadcrumb', () => {
  it('redacts the url and drops auth headers from breadcrumb data', () => {
    const out = scrubBreadcrumb({
      category: 'fetch',
      data: {
        url: 'https://api.test/students?q=alice',
        method: 'GET',
        headers: { authorization: 'Bearer secret', 'x-request-id': 'r1' },
      },
    })
    expect(out.data?.url).toBe('https://api.test/students')
    expect((out.data?.headers as Record<string, unknown>).authorization).toBeUndefined()
    expect((out.data?.headers as Record<string, unknown>)['x-request-id']).toBe('r1')
  })
})

describe('scrubEvent', () => {
  it('redacts request url/query/cookies/headers and nested breadcrumbs', () => {
    const out = scrubEvent({
      request: {
        url: 'https://app/login?next=https://evil.com',
        query_string: 'next=https://evil.com',
        cookies: 'session=abc',
        headers: { authorization: 'Bearer x', 'user-agent': 'jsdom' },
      },
      breadcrumbs: [{ data: { url: '/students?q=bob' } }],
    })
    expect(out.request?.url).toBe('https://app/login')
    expect(out.request?.query_string).toBeUndefined()
    expect(out.request?.cookies).toBeUndefined()
    expect((out.request?.headers as Record<string, unknown>).authorization).toBeUndefined()
    expect((out.request?.headers as Record<string, unknown>)['user-agent']).toBe('jsdom')
    expect(out.breadcrumbs?.[0].data?.url).toBe('/students')
  })

  it('is a no-op when there is no request or breadcrumbs', () => {
    const event = { message: 'boom' }
    expect(scrubEvent(event)).toEqual({ message: 'boom' })
  })
})
