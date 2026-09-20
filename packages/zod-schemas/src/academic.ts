import { z } from 'zod'

/**
 * A boolean that arrives as a *query-string* value.
 *
 * `z.coerce.boolean()` is the wrong tool here and fails silently: it applies
 * JavaScript's `Boolean(value)`, so every non-empty string is `true` —
 * `?archived=false` parses to `true` and the handler returns the opposite of
 * what the caller asked for. There is no validation error to notice, just
 * wrong rows.
 *
 * Accepts the spellings an HTTP client actually sends (`true`/`false`, `1`/`0`,
 * and the bare-flag form `?archived`), plus a real boolean for callers that
 * already parsed the query; anything else fails validation.
 *
 * Deliberately not extracted into a shared module. The frontend bundles this
 * file into its *client* layer, where webpack does not extension-alias the
 * `.js` relative specifiers that this package's NodeNext build requires — so
 * any `import ... from './x.js'` added here breaks the frontend build. (Same
 * reason `index.ts` is unusable from the frontend: import subpaths, not the
 * barrel.) Keep this copy and the ones in `library.ts` / `notifications.ts`
 * in sync.
 */
const queryBoolean = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0', ''])])
  .transform((value) => value === true || value === 'true' || value === '1' || value === '')


const id = z.string().min(1)
const shortText = z.string().trim().min(1).max(200)
const optionalText = z.string().trim().max(4000).nullable().optional()
const isoDateString = z.string().trim().min(1)
const limit = z.coerce.number().int().min(1).max(100).default(20)

export const assignmentTypes = ['HOMEWORK', 'CLASSWORK', 'QUIZ', 'TEST', 'PROJECT'] as const
export const attendanceStatuses = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const
export const enrollmentStatuses = ['ACTIVE', 'DROPPED', 'TRANSFERRED'] as const
export const studentNoteCategories = ['POSITIVE', 'BEHAVIORAL', 'ACADEMIC', 'GENERAL'] as const
export const communicationChannels = ['EMAIL', 'PHONE', 'IN_PERSON', 'MESSAGE'] as const
export const masteryLevels = ['NOT_ASSESSED', 'BEGINNING', 'DEVELOPING', 'PROFICIENT', 'ADVANCED'] as const
export const riskLevels = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const
export const interventionTypes = [
  'TUTORING',
  'PARENT_CONTACT',
  'MODIFIED_ASSIGNMENT',
  'PEER_SUPPORT',
  'EXTRA_PRACTICE',
  'ONE_ON_ONE',
  'STUDY_GROUP',
  'COUNSELOR_REFERRAL',
  'OTHER',
] as const
export const interventionStatuses = ['SUGGESTED', 'PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const
export const learningGoalStatuses = ['ACTIVE', 'ACHIEVED', 'ABANDONED'] as const
export const gradeUpdateReasons = ['CORRECTION', 'RETAKE', 'LATE_WORK', 'REVIEW', 'OTHER'] as const

export const cursorQuerySchema = z.object({ cursor: id.optional(), limit }).strict()
export type CursorQuery = z.infer<typeof cursorQuerySchema>

export const classroomListQuerySchema = cursorQuerySchema.extend({
  archived: queryBoolean.default(false),
  q: z.string().trim().min(1).max(120).optional(),
})
export type ClassroomListQuery = z.infer<typeof classroomListQuerySchema>

export const createClassroomSchema = z.object({
  name: shortText,
  subject: z.string().trim().min(1).max(120),
  gradeLevel: z.string().trim().max(40).nullable().optional(),
  academicYear: z.string().trim().max(40).nullable().optional(),
  schedule: z.unknown().nullable().optional(),
}).strict()
export type CreateClassroomInput = z.infer<typeof createClassroomSchema>

export const updateClassroomSchema = createClassroomSchema.partial().extend({
  isActive: z.boolean().optional(),
})
export type UpdateClassroomInput = z.infer<typeof updateClassroomSchema>

export const createStudentSchema = z.object({
  fullName: shortText,
  email: z.string().email().nullable().optional(),
  phoneE164: z.string().trim().max(40).nullable().optional(),
  parentEmail: z.string().email().nullable().optional(),
  parentPhoneE164: z.string().trim().max(40).nullable().optional(),
  avatarUrl: z.string().url().nullable().optional(),
  externalId: z.string().trim().max(200).nullable().optional(),
  externalSource: z.enum(['LOCAL', 'EMAKTAB', 'GOOGLE_CLASSROOM']).nullable().optional(),
  classroomId: id.optional(),
}).strict()
export type CreateStudentInput = z.infer<typeof createStudentSchema>

export const updateStudentSchema = createStudentSchema.omit({ classroomId: true }).partial().extend({
  isActive: z.boolean().optional(),
})
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>

export const studentListQuerySchema = cursorQuerySchema.extend({
  classroomId: id.optional(),
  q: z.string().trim().min(1).max(120).optional(),
})
export type StudentListQuery = z.infer<typeof studentListQuerySchema>

export const bulkStudentsSchema = z.object({
  classroomId: id,
  students: z.array(createStudentSchema.omit({ classroomId: true })).min(1).max(500),
}).strict()
export type BulkStudentsInput = z.infer<typeof bulkStudentsSchema>

export const enrollStudentSchema = z.object({ studentId: id }).strict()
export type EnrollStudentInput = z.infer<typeof enrollStudentSchema>

export const updateEnrollmentSchema = z.object({
  status: z.enum(enrollmentStatuses),
}).strict()
export type UpdateEnrollmentInput = z.infer<typeof updateEnrollmentSchema>

export const assignmentListQuerySchema = cursorQuerySchema.extend({
  type: z.enum(assignmentTypes).optional(),
  since: isoDateString.optional(),
  until: isoDateString.optional(),
})
export type AssignmentListQuery = z.infer<typeof assignmentListQuerySchema>

export const createAssignmentSchema = z.object({
  topicId: id.nullable().optional(),
  categoryId: id.nullable().optional(),
  title: shortText,
  description: optionalText,
  type: z.enum(assignmentTypes),
  maxScore: z.number().int().positive().max(10000).default(100),
  assignedAt: isoDateString.optional(),
  dueAt: isoDateString.nullable().optional(),
  isPublished: z.boolean().optional(),
}).strict()
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>

export const updateAssignmentSchema = createAssignmentSchema.partial()
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>

export const linkStandardsSchema = z.object({
  standardIds: z.array(id).min(1).max(100),
}).strict()
export type LinkStandardsInput = z.infer<typeof linkStandardsSchema>

export const generateAssignmentSchema = z.object({
  topicId: id.nullable().optional(),
  prompt: z.string().trim().min(1).max(4000).optional(),
  type: z.enum(assignmentTypes).optional(),
}).strict()
export type GenerateAssignmentInput = z.infer<typeof generateAssignmentSchema>

export const gradeCategorySchema = z.object({
  name: shortText,
  weight: z.number().int().positive().max(10000),
  dropLowest: z.number().int().min(0).max(50).default(0),
  color: z.string().trim().max(40).nullable().optional(),
}).strict()
export type GradeCategoryInput = z.infer<typeof gradeCategorySchema>

export const updateGradeCategorySchema = gradeCategorySchema.partial()
export type UpdateGradeCategoryInput = z.infer<typeof updateGradeCategorySchema>

export const learningStandardSchema = z.object({
  code: z.string().trim().min(1).max(80),
  title: shortText,
  description: optionalText,
}).strict()
export type LearningStandardInput = z.infer<typeof learningStandardSchema>

export const updateLearningStandardSchema = learningStandardSchema.partial()
export type UpdateLearningStandardInput = z.infer<typeof updateLearningStandardSchema>

export const bulkLearningStandardsSchema = z.object({
  standards: z.array(learningStandardSchema).min(1).max(1000),
}).strict()
export type BulkLearningStandardsInput = z.infer<typeof bulkLearningStandardsSchema>

export const gradebookQuerySchema = cursorQuerySchema.extend({
  assignmentId: id.optional(),
  studentId: id.optional(),
})
export type GradebookQuery = z.infer<typeof gradebookQuerySchema>

export const upsertGradeSchema = z.object({
  assignmentId: id,
  studentId: id,
  score: z.number().int().min(0).nullable(),
  feedback: z.string().trim().max(4000).nullable().optional(),
}).strict()
export type UpsertGradeInput = z.infer<typeof upsertGradeSchema>

export const updateGradeSchema = upsertGradeSchema.omit({ assignmentId: true, studentId: true }).extend({
  reason: z.enum(gradeUpdateReasons),
})
export type UpdateGradeInput = z.infer<typeof updateGradeSchema>

export const bulkGradesSchema = z.array(upsertGradeSchema).min(1).max(1000)
export type BulkGradesInput = z.infer<typeof bulkGradesSchema>

export const attendanceQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).strict()
export type AttendanceQuery = z.infer<typeof attendanceQuerySchema>

export const upsertAttendanceSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  entries: z.array(z.object({
    studentId: id,
    status: z.enum(attendanceStatuses),
    note: z.string().trim().max(1000).nullable().optional(),
  }).strict()).min(1).max(1000),
}).strict()
export type UpsertAttendanceInput = z.infer<typeof upsertAttendanceSchema>

export const attendanceHistoryQuerySchema = z.object({
  since: isoDateString.optional(),
  until: isoDateString.optional(),
}).strict()
export type AttendanceHistoryQuery = z.infer<typeof attendanceHistoryQuerySchema>

export const studentNoteSchema = z.object({
  classroomId: id,
  studentId: id,
  category: z.enum(studentNoteCategories).default('GENERAL'),
  body: z.string().trim().min(1).max(4000),
  isPrivate: z.boolean().default(false),
}).strict()
export type StudentNoteInput = z.infer<typeof studentNoteSchema>

export const updateStudentNoteSchema = studentNoteSchema.omit({ classroomId: true, studentId: true }).partial()
export type UpdateStudentNoteInput = z.infer<typeof updateStudentNoteSchema>

export const communicationLogSchema = z.object({
  classroomId: id.nullable().optional(),
  studentId: id,
  channel: z.enum(communicationChannels),
  subject: z.string().trim().max(200).nullable().optional(),
  body: z.string().trim().min(1).max(4000),
  actionItems: z.array(z.string().trim().min(1).max(300)).max(50).default([]),
  occurredAt: isoDateString.optional(),
}).strict()
export type CommunicationLogInput = z.infer<typeof communicationLogSchema>

export const updateCommunicationLogSchema = communicationLogSchema.omit({ studentId: true }).partial()
export type UpdateCommunicationLogInput = z.infer<typeof updateCommunicationLogSchema>

export const riskScoresQuerySchema = cursorQuerySchema.extend({
  level: z.enum(riskLevels).optional(),
  recomputed: queryBoolean.optional(),
})
export type RiskScoresQuery = z.infer<typeof riskScoresQuerySchema>

export const createInterventionSchema = z.object({
  studentId: id,
  type: z.enum(interventionTypes).default('OTHER'),
  title: shortText,
  description: optionalText,
  aiRationale: optionalText,
  status: z.enum(interventionStatuses).default('PLANNED'),
  effectivenessRating: z.number().int().min(1).max(5).nullable().optional(),
}).strict()
export type CreateInterventionInput = z.infer<typeof createInterventionSchema>

export const updateInterventionSchema = createInterventionSchema.omit({ studentId: true }).partial()
export type UpdateInterventionInput = z.infer<typeof updateInterventionSchema>

export const interventionNoteSchema = z.object({
  body: z.string().trim().min(1).max(4000),
}).strict()
export type InterventionNoteInput = z.infer<typeof interventionNoteSchema>

export const learningGoalSchema = z.object({
  classroomId: id,
  title: shortText,
  description: optionalText,
  targetMetric: z.string().trim().max(120).nullable().optional(),
  targetValue: z.string().trim().max(120).nullable().optional(),
  progressPercentage: z.number().int().min(0).max(100).default(0),
  status: z.enum(learningGoalStatuses).default('ACTIVE'),
  milestones: z.array(z.unknown()).default([]),
  dueAt: isoDateString.nullable().optional(),
}).strict()
export type LearningGoalInput = z.infer<typeof learningGoalSchema>

export const updateLearningGoalSchema = learningGoalSchema.partial()
export type UpdateLearningGoalInput = z.infer<typeof updateLearningGoalSchema>
