/**
 * Phase 3 — the authoritative list of tenant-scoped Prisma models.
 *
 * This set must stay in lockstep with the tables carrying a
 * `tenant_isolation_policy` in
 * `prisma/migrations/20260624000001_phase2_rls_policies/migration.sql`.
 * `test/tenant-model-registry.spec.ts` asserts the two agree by querying
 * `pg_policies`, so drift fails the build rather than silently leaving a table
 * unstamped.
 *
 * Keys are Prisma delegate names (camelCase); the comment is the SQL table.
 */
export const TENANT_MODELS: ReadonlySet<string> = new Set([
  'aiUsageEvent', // AiUsageEvent
  'assignment', // Assignment
  'assignmentStandard', // AssignmentStandard
  'attendanceRecord', // AttendanceRecord
  'calendarCategory', // CalendarCategory
  'calendarEvent', // CalendarEvent
  'classSession', // ClassSession
  'classSessionConsent', // ClassSessionConsent
  'classroom', // Classroom
  'communicationLog', // CommunicationLog
  'enrollment', // Enrollment
  'grade', // Grade
  'gradeCategory', // GradeCategory
  'gradeChangeLog', // GradeChangeLog
  'intervention', // Intervention
  'interventionNote', // InterventionNote
  'invitation', // Invitation
  'learningGoal', // LearningGoal
  'learningStandard', // LearningStandard
  'lessonPlan', // LessonPlan
  'libraryFavorite', // LibraryFavorite
  'presentation', // Presentation
  'quiz', // Quiz
  'resource', // Resource
  'riskScore', // RiskScore
  'sessionBookmark', // SessionBookmark
  'sessionSummary', // SessionSummary
  'standardMastery', // StandardMastery
  'student', // Student
  'studentNote', // StudentNote
  'syllabusTopic', // SyllabusTopic
  'syllabusUnit', // SyllabusUnit
  'transcriptChunk', // TranscriptChunk
])

/** Operations whose payload creates new rows — these get `schoolId` stamped. */
export const CREATE_OPERATIONS: ReadonlySet<string> = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
  'upsert',
])

/**
 * Operations that mutate existing rows. These must never carry a `schoolId`:
 * changing it would move a row between tenants, which no application flow is
 * allowed to do.
 */
export const UPDATE_OPERATIONS: ReadonlySet<string> = new Set([
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
])
