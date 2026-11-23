import { describe, expect, it } from 'vitest'
import type { NotificationItem } from '@app/types'
import { describeNotice, relativeTime } from '@/components/notifications/notice-model'
import { formatDayMonth } from '@/lib/dates'

function item(extra: Partial<NotificationItem>): NotificationItem {
  return {
    id: 'n1',
    type: 'job_completed',
    title: 'Ai Generation ready',
    body: null,
    payload: {},
    readAt: null,
    createdAt: new Date(2026, 8, 11, 9, 0).toISOString(),
    ...extra,
  }
}

describe('describeNotice', () => {
  it('names a finished generation job by what it made, and links to its section', () => {
    const notice = describeNotice(item({ payload: { queue: 'ai-generation', jobName: 'lesson-plan' } }))
    expect(notice).toMatchObject({ kind: 'lesson', failed: false, unread: true, href: '/app/library?type=lesson', text: null })
    expect(describeNotice(item({ payload: { queue: 'ai-generation', jobName: 'quiz-scan' } })).kind).toBe('quiz')
    expect(describeNotice(item({ payload: { queue: 'ai-generation', jobName: 'resource-generate' } })).href).toBe(
      '/app/library?type=handout',
    )
  })

  it('marks failures and sends them nowhere', () => {
    const notice = describeNotice(
      item({ type: 'job_failed', body: 'Gemini 403', payload: { queue: 'ai-generation', jobName: 'presentation-generate' } }),
    )
    expect(notice).toMatchObject({ kind: 'presentation', failed: true, href: null, text: null })
  })

  it('knows the other queues a teacher cares about', () => {
    expect(describeNotice(item({ payload: { queue: 'sync-google-calendar' } }))).toMatchObject({
      kind: 'calendar',
      href: '/app/week',
    })
    expect(describeNotice(item({ payload: { queue: 'export', jobName: 'export:lesson' } }))).toMatchObject({
      kind: 'export',
      href: null,
    })
  })

  it('falls back to a plain "task" for anything it can’t name', () => {
    expect(describeNotice(item({ payload: { queue: 'email', jobName: 'email:verify' } }))).toMatchObject({
      kind: 'other',
      href: null,
    })
  })

  it('opens the recap for a lesson summary', () => {
    expect(
      describeNotice(item({ payload: { queue: 'ai-generation', jobName: 'summary:teacher', sessionId: 's 1' } })).href,
    ).toBe('/app/live/s%201')
  })

  it('uses an in-app href from the payload, never an outside one', () => {
    expect(describeNotice(item({ payload: { href: '/lessons/abc', queue: 'ai-generation', jobName: 'lesson-plan' } })).href).toBe(
      '/lessons/abc',
    )
    expect(
      describeNotice(item({ payload: { href: 'https://example.com', queue: 'ai-generation', jobName: 'lesson-plan' } })).href,
    ).toBe('/app/library?type=lesson')
    expect(describeNotice(item({ payload: { href: '//example.com' } })).href).toBeNull()
  })

  it('keeps the server’s words for announcements, and reads readAt', () => {
    const notice = describeNotice(
      item({ type: 'system', title: 'Yangi imkoniyat', body: 'Batafsil', readAt: new Date().toISOString() }),
    )
    expect(notice).toMatchObject({ kind: 'other', unread: false, text: { title: 'Yangi imkoniyat', body: 'Batafsil' } })
  })
})

describe('relativeTime', () => {
  const now = new Date(2026, 8, 11, 10, 0).getTime()
  const ago = (date: Date) => date.toISOString()

  it('steps from now to minutes to hours', () => {
    expect(relativeTime(ago(new Date(2026, 8, 11, 9, 59, 40)), now)).toEqual({ unit: 'now' })
    expect(relativeTime(ago(new Date(2026, 8, 11, 9, 55)), now)).toEqual({ unit: 'minutes', count: 5 })
    expect(relativeTime(ago(new Date(2026, 8, 11, 7, 0)), now)).toEqual({ unit: 'hours', count: 3 })
    expect(relativeTime(ago(new Date(2026, 8, 10, 20, 0)), now)).toEqual({ unit: 'hours', count: 14 })
  })

  it('then yesterday, days, and a date after a week', () => {
    expect(relativeTime(ago(new Date(2026, 8, 10, 8, 0)), now)).toEqual({ unit: 'yesterday' })
    expect(relativeTime(ago(new Date(2026, 8, 8, 12, 0)), now)).toEqual({ unit: 'days', count: 3 })
    expect(relativeTime(ago(new Date(2026, 8, 1, 12, 0)), now)).toEqual({ unit: 'date' })
  })

  it('never reports the future', () => {
    expect(relativeTime(ago(new Date(2026, 8, 11, 10, 5)), now)).toEqual({ unit: 'now' })
  })
})

describe('formatDayMonth', () => {
  it('spells Uzbek out and leaves the rest to Intl', () => {
    expect(formatDayMonth(new Date(2026, 8, 10), 'uz')).toBe('10-sentabr')
    expect(formatDayMonth(new Date(2026, 0, 4), 'uz')).toBe('4-yanvar')
    expect(formatDayMonth(new Date(2026, 8, 10), 'en')).toBe('September 10')
  })
})
