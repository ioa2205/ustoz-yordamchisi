// Route builders for the app. Edge-safe: middleware imports this file, so no React and no Node APIs.
export type DocKind = 'lesson' | 'slides' | 'quiz' | 'handout'
export type WeekView = 'week' | 'day' | 'month' | 'list'
export type JournalView = 'attendance' | 'marks'
export type SettingsSection =
  | 'profile'
  | 'preferences'
  | 'notifications'
  | 'security'
  | 'integrations'

export const DOC_SEGMENT: Record<DocKind, string> = {
  lesson: 'lessons',
  slides: 'slides',
  quiz: 'quizzes',
  handout: 'handouts',
}
const KIND_BY_LIBRARY_TYPE: Record<string, DocKind> = {
  LESSON_PLAN: 'lesson',
  PRESENTATION: 'slides',
  QUIZ: 'quiz',
  RESOURCE: 'handout',
}
export const kindFromLibraryType = (type: string): DocKind | null =>
  KIND_BY_LIBRARY_TYPE[type] ?? null

type Query = Record<string, string | number | boolean | null | undefined>
function withQuery(path: string, q?: Query): string {
  if (!q) return path
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === false || v === '') continue
    sp.set(k, v === true ? '1' : String(v))
  }
  const s = sp.toString()
  return s ? `${path}?${s}` : path
}
const seg = (id: string) => encodeURIComponent(id)
type Opt<T> = T | undefined // optional fields accept undefined (exactOptionalPropertyTypes)
const STUDENTS_PATH = '/app/students'
const SETTINGS_PATH = '/app/settings'

export const routes = {
  today: (q?: { welcome?: Opt<boolean> }) => withQuery('/app', q),
  week: (q?: { view?: Opt<WeekView>; date?: Opt<string>; event?: Opt<string> }) =>
    withQuery('/app/week', q),
  classes: (q?: { archived?: Opt<boolean> }) => withQuery('/app/classes', q),
  class: (id: string) => `/app/classes/${seg(id)}`,
  classStudents: (id: string, q?: { student?: Opt<string> }) =>
    withQuery(`/app/classes/${seg(id)}/students`, q),
  classJournal: (id: string, q?: { view?: Opt<JournalView>; date?: Opt<string> }) =>
    withQuery(`/app/classes/${seg(id)}/journal`, q),
  classPlan: (id: string, q?: { topic?: Opt<string> }) =>
    withQuery(`/app/classes/${seg(id)}/plan`, q),
  classSupport: (id: string, q?: { plan?: Opt<string> }) =>
    withQuery(`/app/classes/${seg(id)}/support`, q),
  student: (id: string, q?: { classroomId?: Opt<string> }) =>
    withQuery(`${STUDENTS_PATH}/${seg(id)}`, q),
  library: (q?: { type?: Opt<DocKind>; q?: Opt<string>; fav?: Opt<boolean> }) =>
    withQuery('/app/library', q),
  doc: (kind: DocKind, id: string) => `/app/library/${DOC_SEGMENT[kind]}/${seg(id)}`,
  create: (q?: {
    kind?: Opt<DocKind>
    classroomId?: Opt<string>
    topic?: Opt<string>
    subject?: Opt<string>
    grade?: Opt<string>
    event?: Opt<string>
    from?: Opt<string>
  }) => withQuery('/app/create', q),
  live: (q?: { lesson?: Opt<string>; event?: Opt<string>; classroomId?: Opt<string> }) =>
    withQuery('/app/live', q),
  recap: (sessionId: string) => `/app/live/${seg(sessionId)}`,
  settings: (section: SettingsSection = 'profile') => `${SETTINGS_PATH}/${section}`,
  googleCalendar: (q?: { status?: Opt<string> }) =>
    withQuery(`${SETTINGS_PATH}/integrations/google-calendar`, q),
} as const

export const withinRoute = (path: string, base: string): boolean =>
  path === base || path.startsWith(`${base}/`)

export const isStudentPath = (path: string): boolean => withinRoute(path, STUDENTS_PATH)
export const isSettingsPath = (path: string): boolean => withinRoute(path, SETTINGS_PATH)

/** `/app` and everything under it, but not `/apple-touch-icon.png` (P-5). */
export const isAppPath = (path: string): boolean => withinRoute(path, routes.today())

/** Focus mode: the live lesson page hides the shell bars and draws its own. */
export const isFocusPath = (path: string): boolean => path === routes.live()
