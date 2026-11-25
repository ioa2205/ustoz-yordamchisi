import { describe, expect, it } from 'vitest'
import { isAppPath, isFocusPath, kindFromLibraryType, routes } from '@/lib/routes'

describe('route builders', () => {
  it('builds the plain paths', () => {
    expect(routes.today()).toBe('/app')
    expect(routes.week()).toBe('/app/week')
    expect(routes.classes()).toBe('/app/classes')
    expect(routes.class('c1')).toBe('/app/classes/c1')
    expect(routes.classStudents('c1')).toBe('/app/classes/c1/students')
    expect(routes.classJournal('c1')).toBe('/app/classes/c1/journal')
    expect(routes.classPlan('c1')).toBe('/app/classes/c1/plan')
    expect(routes.classSupport('c1')).toBe('/app/classes/c1/support')
    expect(routes.student('st1')).toBe('/app/students/st1')
    expect(routes.library()).toBe('/app/library')
    expect(routes.create()).toBe('/app/create')
    expect(routes.live()).toBe('/app/live')
    expect(routes.recap('s1')).toBe('/app/live/s1')
    expect(routes.settings()).toBe('/app/settings/profile')
    expect(routes.settings('preferences')).toBe('/app/settings/preferences')
    expect(routes.googleCalendar()).toBe('/app/settings/integrations/google-calendar')
  })

  it('adds only the query params that are set', () => {
    expect(routes.today({ welcome: true })).toBe('/app?welcome=1')
    expect(routes.today({ welcome: false })).toBe('/app')
    expect(routes.week({ view: 'day', date: '2026-01-05' })).toBe(
      '/app/week?view=day&date=2026-01-05',
    )
    expect(routes.week({ event: undefined })).toBe('/app/week')
    expect(routes.classJournal('c1', { view: 'marks', date: '' })).toBe(
      '/app/classes/c1/journal?view=marks',
    )
    expect(routes.library({ type: 'quiz', q: 'a b', fav: true })).toBe(
      '/app/library?type=quiz&q=a+b&fav=1',
    )
    expect(routes.create({ kind: 'lesson', classroomId: 'c1', from: 'l1' })).toBe(
      '/app/create?kind=lesson&classroomId=c1&from=l1',
    )
    expect(routes.live({ lesson: 'l1' })).toBe('/app/live?lesson=l1')
    expect(routes.googleCalendar({ status: 'connected' })).toBe(
      '/app/settings/integrations/google-calendar?status=connected',
    )
  })

  it('encodes ids', () => {
    expect(routes.class('a/b c')).toBe('/app/classes/a%2Fb%20c')
    expect(routes.student('x?y')).toBe('/app/students/x%3Fy')
  })

  it('maps a document kind to its segment', () => {
    expect(routes.doc('lesson', 'l1')).toBe('/app/library/lessons/l1')
    expect(routes.doc('slides', 'p1')).toBe('/app/library/slides/p1')
    expect(routes.doc('quiz', 'q1')).toBe('/app/library/quizzes/q1')
    expect(routes.doc('handout', 'r1')).toBe('/app/library/handouts/r1')
  })

  it('maps API library types to kinds', () => {
    expect(kindFromLibraryType('LESSON_PLAN')).toBe('lesson')
    expect(kindFromLibraryType('PRESENTATION')).toBe('slides')
    expect(kindFromLibraryType('QUIZ')).toBe('quiz')
    expect(kindFromLibraryType('RESOURCE')).toBe('handout')
    expect(kindFromLibraryType('OTHER')).toBeNull()
  })

  it('isAppPath matches /app and its children only', () => {
    expect(isAppPath('/app')).toBe(true)
    expect(isAppPath('/app/week')).toBe(true)
    expect(isAppPath('/apple-touch-icon.png')).toBe(false)
    expect(isAppPath('/application')).toBe(false)
    expect(isAppPath('/')).toBe(false)
  })

  it('isFocusPath matches only /app/live', () => {
    expect(isFocusPath('/app/live')).toBe(true)
    expect(isFocusPath('/app/live/s1')).toBe(false)
    expect(isFocusPath('/app')).toBe(false)
  })
})
