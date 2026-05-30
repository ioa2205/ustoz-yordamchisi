/**
 * Centralized query-key factory. Every key is a `const`-asserted tuple so
 * `queryClient.invalidateQueries({ queryKey: qk.classrooms.detail(id) })`
 * gets exact-match narrowing — TypeScript catches typos and shape drift.
 *
 * Convention: `qk.<domain>.<view>(...args)`. Lists take the params object
 * verbatim so paged-list queries cache per filter combo.
 */
type ListParams = Record<string, unknown> | object | undefined

export const qk = {
  me: () => ['me'] as const,
  profile: () => ['me', 'profile'] as const,
  preferences: () => ['me', 'preferences'] as const,
  integrations: () => ['me', 'integrations'] as const,

  classrooms: {
    list: (params?: ListParams) => ['classrooms', 'list', params ?? null] as const,
    detail: (id: string) => ['classrooms', 'detail', id] as const,
    dashboard: (id: string) => ['classrooms', 'dashboard', id] as const,
    gradebook: (id: string, params?: ListParams) =>
      ['classrooms', 'gradebook', id, params ?? null] as const,
    gradeCategories: (id: string) => ['classrooms', 'grade-categories', id] as const,
    attendance: (id: string, date: string) =>
      ['classrooms', 'attendance', id, date] as const,
    attendanceMonth: (id: string, month: string) =>
      ['classrooms', 'attendance-month', id, month] as const,
    riskScores: (id: string, params?: ListParams) =>
      ['classrooms', 'risk-scores', id, params ?? null] as const,
    interventions: (id: string) => ['classrooms', 'interventions', id] as const,
    assignments: (id: string, params?: ListParams) =>
      ['classrooms', 'assignments', id, params ?? null] as const,
    syllabus: (id: string) => ['classrooms', 'syllabus', id] as const,
  },
  students: {
    list: (classroomId: string, params?: ListParams) =>
      ['students', 'list', classroomId, params ?? null] as const,
    detail: (id: string) => ['students', 'detail', id] as const,
    attendance: (id: string) => ['students', 'attendance', id] as const,
    notes: (id: string) => ['students', 'notes', id] as const,
    communication: (id: string) => ['students', 'communication', id] as const,
    goals: (id: string) => ['students', 'goals', id] as const,
    standards: (id: string) => ['students', 'standards', id] as const,
  },
  assignments: {
    list: (params?: ListParams) => ['assignments', 'list', params ?? null] as const,
    detail: (id: string) => ['assignments', 'detail', id] as const,
  },
  grades: {
    list: (params?: ListParams) => ['grades', 'list', params ?? null] as const,
  },
  attendance: {
    list: (params?: ListParams) => ['attendance', 'list', params ?? null] as const,
  },
  syllabus: {
    list: (params?: ListParams) => ['syllabus', 'list', params ?? null] as const,
  },
  interventions: {
    list: (params?: ListParams) => ['interventions', 'list', params ?? null] as const,
    detail: (id: string) => ['interventions', 'detail', id] as const,
  },
  lessons: {
    list: (params?: ListParams) => ['lessons', 'list', params ?? null] as const,
    detail: (id: string) => ['lessons', 'detail', id] as const,
  },
  resources: {
    list: (params?: ListParams) => ['resources', 'list', params ?? null] as const,
    detail: (id: string) => ['resources', 'detail', id] as const,
  },
  presentations: {
    list: (params?: ListParams) => ['presentations', 'list', params ?? null] as const,
    detail: (id: string) => ['presentations', 'detail', id] as const,
  },
  quizzes: {
    list: (params?: ListParams) => ['quizzes', 'list', params ?? null] as const,
    detail: (id: string) => ['quizzes', 'detail', id] as const,
  },
  library: {
    list: (params?: ListParams) => ['library', 'list', params ?? null] as const,
    favorites: () => ['library', 'favorites'] as const,
  },
  calendar: {
    events: (params?: ListParams) => ['calendar', 'events', params ?? null] as const,
  },
  community: {
    posts: (params?: ListParams) => ['community', 'posts', params ?? null] as const,
  },
  scribe: {
    sessions: (params?: ListParams) => ['scribe', 'sessions', params ?? null] as const,
  },
  files: {
    detail: (id: string) => ['files', 'detail', id] as const,
  },
  notifications: {
    list: (params?: ListParams) => ['notifications', 'list', params ?? null] as const,
  },
  jobs: {
    detail: (id: string) => ['jobs', 'detail', id] as const,
  },
  admin: {
    whoami: () => ['admin', 'whoami'] as const,
    users: (params?: ListParams) => ['admin', 'users', params ?? null] as const,
    user: (id: string) => ['admin', 'users', 'detail', id] as const,
    userTimeline: (id: string, params?: ListParams) =>
      ['admin', 'users', 'timeline', id, params ?? null] as const,
    userSessions: (id: string) => ['admin', 'users', 'sessions', id] as const,
    dashboard: {
      overview: () => ['admin', 'dashboard', 'overview'] as const,
      trends: (params?: ListParams) => ['admin', 'dashboard', 'trends', params ?? null] as const,
      systemHealth: () => ['admin', 'dashboard', 'system-health'] as const,
      anomalies: () => ['admin', 'dashboard', 'anomalies'] as const,
    },
    audit: (params?: ListParams) => ['admin', 'audit', params ?? null] as const,
    auditActions: () => ['admin', 'audit', 'actions'] as const,
    impersonation: {
      active: () => ['admin', 'impersonation', 'active'] as const,
    },
    savedViews: (kind?: string) => ['admin', 'saved-views', kind ?? null] as const,
    permissions: {
      catalog: () => ['admin', 'permissions', 'catalog'] as const,
      roles: () => ['admin', 'permissions', 'roles'] as const,
      grants: () => ['admin', 'permissions', 'grants'] as const,
    },
    flags: {
      list: () => ['admin', 'flags', 'list'] as const,
      detail: (key: string) => ['admin', 'flags', 'detail', key] as const,
    },
    content: {
      reports: () => ['admin', 'content', 'reports'] as const,
      aiFlags: () => ['admin', 'content', 'ai-flags'] as const,
    },
    ai: {
      costs: (params?: ListParams) => ['admin', 'ai', 'costs', params ?? null] as const,
      topUsers: (params?: ListParams) => ['admin', 'ai', 'top-users', params ?? null] as const,
      promptVersions: () => ['admin', 'ai', 'prompt-versions'] as const,
    },
    ops: {
      queues: () => ['admin', 'ops', 'queues'] as const,
      queueJobs: (name: string, params?: ListParams) =>
        ['admin', 'ops', 'queue-jobs', name, params ?? null] as const,
      slowQueries: (limit?: number) => ['admin', 'ops', 'slow-queries', limit ?? null] as const,
      dbConnections: () => ['admin', 'ops', 'db-connections'] as const,
      cacheStats: () => ['admin', 'ops', 'cache-stats'] as const,
    },
    gdpr: (params?: ListParams) => ['admin', 'gdpr', params ?? null] as const,
  },
} as const

export type Qk = typeof qk
