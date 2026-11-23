// Old URL → new URL map (plan Appendix A.1). Pure and edge-safe: middleware imports it, so it
// imports only ./index. Returns null for every /app path and for paths that aren't legacy.
import { routes, type SettingsSection } from './index'

const SETTINGS_SECTIONS: ReadonlySet<string> = new Set([
  'profile',
  'notifications',
  'security',
  'integrations',
])

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/**
 * Joins the target (which may already hold its own query) with the incoming query.
 * `consumed` params are dropped, and params the rule sets itself win over incoming ones.
 * `keep: false` drops the incoming query entirely.
 */
function withKept(
  target: string,
  search: URLSearchParams,
  { keep = true, consumed = [] }: { keep?: boolean; consumed?: readonly string[] } = {},
): string {
  if (!keep) return target
  const [path = target, ownQuery = ''] = target.split('?')
  const out = new URLSearchParams(ownQuery)
  const skip = new Set([...consumed, ...out.keys()])
  for (const key of new Set(search.keys())) {
    if (skip.has(key)) continue
    for (const value of search.getAll(key)) out.append(key, value)
  }
  const qs = out.toString()
  return qs ? `${path}?${qs}` : path
}

export function mapLegacyPath(pathname: string, search: URLSearchParams): string | null {
  const trimmed = pathname.replace(/\/+$/, '')
  if (trimmed === '' || trimmed === '/app' || trimmed.startsWith('/app/')) return null
  const parts = trimmed.split('/')
  const depth = parts.length - 1
  const head = parts[1]
  const a = parts[2]
  const b = parts[3]

  switch (head) {
    case 'dashboard':
      return depth === 1 ? withKept(routes.today(), search) : null

    case 'calendar':
      return depth === 1 ? withKept(routes.week(), search) : null

    case 'classrooms': {
      if (depth === 1) return withKept(routes.classes(), search)
      const id = decode(a ?? '')
      if (depth === 2) return withKept(routes.class(id), search)
      if (depth === 3) {
        switch (b) {
          case 'roster':
            return withKept(routes.classStudents(id), search)
          case 'attendance':
            return withKept(routes.classJournal(id, { view: 'attendance' }), search)
          case 'gradebook':
            return withKept(routes.classJournal(id, { view: 'marks' }), search)
          case 'syllabus':
          case 'assignments':
            return withKept(routes.classPlan(id), search)
          case 'interventions':
            return withKept(routes.classSupport(id), search)
        }
      }
      // /notes and anything else under a class land on its overview.
      return withKept(routes.class(id), search, { keep: false })
    }

    case 'gradebook': {
      if (depth !== 1) return null
      const classroomId = search.get('classroomId')
      if (!classroomId) return withKept(routes.classes(), search, { keep: false })
      return withKept(routes.classJournal(classroomId, { view: 'marks' }), search, {
        consumed: ['classroomId'],
      })
    }

    case 'interventions': {
      if (depth === 1) {
        const classroomId = search.get('classroomId')
        if (!classroomId) return withKept(routes.classes(), search, { keep: false })
        return withKept(routes.classSupport(classroomId), search, { consumed: ['classroomId'] })
      }
      return withKept(routes.classes(), search, { keep: false })
    }

    case 'lessons':
    case 'presentations':
    case 'quizzes':
    case 'resources': {
      const kind =
        head === 'lessons'
          ? 'lesson'
          : head === 'presentations'
            ? 'slides'
            : head === 'quizzes'
              ? 'quiz'
              : 'handout'
      if (depth === 1) return withKept(routes.library({ type: kind }), search)
      if (depth !== 2) return null
      if (a === 'new') return withKept(routes.create({ kind }), search)
      return withKept(routes.doc(kind, decode(a ?? '')), search)
    }

    case 'library':
      return depth === 1 ? withKept(routes.library(), search) : null

    case 'live-class': {
      if (depth !== 1) return null
      const recap = search.get('recap')
      if (recap) return withKept(routes.recap(recap), search, { consumed: ['recap'] })
      return withKept(routes.live(), search)
    }

    case 'class-scribe':
      return depth === 2 ? withKept(routes.recap(decode(a ?? '')), search, { keep: false }) : null

    case 'students':
      return depth === 2 ? withKept(routes.student(decode(a ?? '')), search) : null

    case 'settings': {
      if (depth === 1) return withKept(routes.settings(), search)
      if (depth === 2 && a) {
        if (a === 'appearance') return withKept(routes.settings('preferences'), search)
        if (SETTINGS_SECTIONS.has(a)) {
          return withKept(routes.settings(a as SettingsSection), search)
        }
        return null
      }
      if (depth === 3 && a === 'integrations' && b === 'google-calendar') {
        return withKept(routes.googleCalendar(), search)
      }
      return null
    }
  }
  return null
}
