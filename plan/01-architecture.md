# Phase 01 — Target Architecture

> Companion to [00-analysis.md](./00-analysis.md). Every phase file refers back to this document by section number. If a phase departs from what is written here, the phase doc says so explicitly under **Trade-offs**.
>
> A note on inputs: the original brief mentions "Drizzle", "Lucia", and "Hono" in a few places; the **locked stack** in the brief itself says Prisma, Auth.js v5 + Passport JWT, NestJS. This document follows the locked stack. The mentions in the brief are vestigial.

---

## 0. Stack reference card

```
Monorepo:        Turborepo 2.x + pnpm 9 workspaces
Frontend:        Next.js 15 (App Router) + React 19 + TypeScript 5.6 + Tailwind 4 + shadcn/ui
                 TanStack Query v5 + Zustand 5 + next-intl 3
Backend (API):   NestJS 10 + TypeScript + Node 22 LTS
AI service:      Python 3.12 + FastAPI + google-genai SDK
DB:              PostgreSQL 16 + Prisma 6 (latest)
Cache/queue:     Redis 7 (single instance, can be upgraded to cluster)
Real-time:       Socket.io 4 with @socket.io/redis-adapter
Background:      BullMQ 5 (Redis-backed)
Auth:            Auth.js v5 (frontend) + Passport JWT (backend) + Argon2id + Google OAuth
Validation:      Zod 3 (shared) + class-validator (NestJS DTOs)
Storage:         Cloudflare R2 (S3-compatible)
Email:           Resend
Errors/obs:      Sentry + OpenTelemetry → Grafana Cloud (Tempo + Loki + Mimir, free tier)
Logging:         pino (structured JSON)
Testing:         Vitest, Playwright, Supertest, pytest
Deploy:          Docker + Fly.io (single-region first; multi-region ready)
CI:              GitHub Actions
```

Stable version pins live in [`package.json` engines](#) and [`pyproject.toml`](#) — phase files name them.

---

## 1. Monorepo Layout

```
teacher-assistant/                                # repo root
├── .github/
│   └── workflows/
│       ├── ci.yml                                # lint + test + typecheck all packages
│       ├── deploy-backend.yml                    # backend → Fly.io
│       ├── deploy-frontend.yml                   # frontend → Fly.io
│       ├── deploy-ai.yml                         # ai-service → Fly.io
│       └── preview.yml                           # per-PR preview environments
│
├── frontend/                                     # Next.js 15 frontend (deployable)
│   ├── src/
│   │   ├── app/                                  # App Router
│   │   │   ├── (marketing)/                      # public marketing routes
│   │   │   ├── (auth)/                           # /login, /register, /auth/google/callback
│   │   │   ├── (app)/                            # /dashboard/* protected app routes
│   │   │   └── api/auth/[...nextauth]/           # Auth.js v5 handler
│   │   ├── components/                           # app-level composed components
│   │   ├── features/                             # vertical-slice feature modules
│   │   │   ├── lesson-copilot/
│   │   │   ├── gradebook/
│   │   │   ├── class-scribe/
│   │   │   └── ...
│   │   ├── lib/
│   │   │   ├── api-client.ts                     # generated OpenAPI client wrapper
│   │   │   ├── auth.ts                           # auth.js v5 config
│   │   │   └── query-client.ts                   # TanStack Query setup
│   │   ├── stores/                               # Zustand stores (UI state only)
│   │   └── styles/
│   ├── messages/                                 # next-intl JSON dictionaries (en/ru/uz)
│   ├── public/
│   ├── next.config.ts
│   ├── tailwind.config.ts
│   ├── Dockerfile
│   ├── fly.toml
│   └── package.json
│
├── backend/                                      # NestJS backend (deployable)
│   ├── src/
│   │   ├── main.ts                               # bootstrap, helmet, validation pipe
│   │   ├── app.module.ts
│   │   ├── common/
│   │   │   ├── filters/                          # global HttpExceptionFilter
│   │   │   ├── interceptors/                     # logging, transform, request-id
│   │   │   ├── pipes/                            # ZodValidationPipe
│   │   │   ├── guards/                           # JwtAuthGuard, RolesGuard
│   │   │   └── decorators/                       # @CurrentUser, @Roles, @Public
│   │   ├── config/                               # env validation (Zod)
│   │   ├── modules/
│   │   │   ├── auth/                             # local + Google + refresh
│   │   │   ├── users/
│   │   │   ├── classrooms/
│   │   │   ├── students/
│   │   │   ├── assignments/
│   │   │   ├── grades/
│   │   │   ├── attendance/
│   │   │   ├── syllabus/
│   │   │   ├── interventions/
│   │   │   ├── lessons/
│   │   │   ├── resources/
│   │   │   ├── presentations/
│   │   │   ├── library/
│   │   │   ├── calendar/
│   │   │   ├── community/
│   │   │   ├── class-scribe/
│   │   │   ├── ai-gateway/                       # NestJS ↔ FastAPI client
│   │   │   ├── files/                            # R2 signed URLs
│   │   │   ├── jobs/                             # BullMQ producers + workers
│   │   │   ├── notifications/
│   │   │   ├── admin/
│   │   │   └── realtime/                         # Socket.io gateway
│   │   └── prisma/                               # PrismaService (DI)
│   ├── prisma/                                   # schema + migrations + seed
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── test/                                     # Supertest integration tests
│   ├── Dockerfile
│   ├── fly.toml
│   └── package.json
│
├── ai-service/                                   # Python FastAPI microservice (deployable)
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── routers/
│   │   │   ├── lesson.py
│   │   │   ├── resource.py
│   │   │   ├── assessment.py
│   │   │   ├── analytics.py                      # analyze-class, analyze-student, risk
│   │   │   ├── transcription.py
│   │   │   └── health.py
│   │   ├── services/
│   │   │   ├── gemini.py                         # Gemini client + retries + cache
│   │   │   ├── prompts/                          # versioned prompt templates
│   │   │   ├── tokens.py                         # cost estimation
│   │   │   └── streaming.py                      # SSE helpers
│   │   └── middleware/
│   │       └── shared_secret.py                  # internal-only auth
│   ├── tests/
│   ├── pyproject.toml
│   ├── Dockerfile
│   └── fly.toml
│
├── packages/                                     # shared TypeScript libraries
│   ├── types/                                    # @app/types
│   │   └── src/
│   │       ├── api/                              # OpenAPI-generated types
│   │       ├── domain/                           # domain enums shared FE/BE
│   │       └── ai/                               # AI service contract types
│   │
│   ├── zod-schemas/                              # @app/zod-schemas
│   │   └── src/
│   │       ├── auth.ts
│   │       ├── lesson.ts
│   │       └── ...                               # imported by both frontend and backend
│   │
│   ├── ui/                                       # @app/ui
│   │   ├── src/
│   │   │   ├── components/                       # shadcn primitives + brand wrappers
│   │   │   ├── hooks/
│   │   │   └── styles/                           # tokens, globals
│   │   └── package.json
│   │
│   ├── config/                                   # @app/config
│   │   ├── eslint/                               # shared eslint preset
│   │   ├── tsconfig/                             # base.json, nextjs.json, nestjs.json, lib.json
│   │   ├── prettier/
│   │   └── tailwind/                             # tailwind preset re-exported
│   │
│   └── observability/                            # @app/observability
│       └── src/
│           ├── otel.ts                           # OpenTelemetry init (Node)
│           ├── logger.ts                         # pino factory
│           └── sentry.ts
│
├── infrastructure/
│   ├── docker-compose.yml                        # dev: postgres + redis + mailcatcher
│   ├── fly/                                      # shared fly.io configs (regions, secrets)
│   └── grafana/                                  # dashboards as JSON
│
├── scripts/
│   ├── migrate.sh
│   ├── seed.sh
│   └── data-migration/                           # one-shot scripts for cutover (phase 23)
│
├── plan/                                         # this directory
├── pnpm-workspace.yaml                           # workspaces: frontend, backend, ai-service, packages/*
├── turbo.json
├── package.json                                  # root
├── .env.example                                  # composite
├── .gitignore
├── .nvmrc                                        # 22.x
└── README.md
```

### Why this layout
- **Flat top level**: `frontend/`, `backend/`, `ai-service/` are deployables, each in its own folder. No `apps/` or `services/` wrapper — easier to find, easier to onboard.
- **`packages/`** holds shared TypeScript libraries (types, schemas, UI primitives, config presets). The AI service consumes contracts via a Python codegen step (Phase 5), so it does not depend on `packages/` at runtime.
- **Each deployable has its own Dockerfile and fly.toml.** Independent deploy lifecycles.
- **Prisma schema lives in `backend/prisma/`** (not a separate package). Only the backend touches the DB; co-locating the schema removes a layer of indirection that didn't pay rent in earlier attempts.
- **`packages/zod-schemas` is the FE/BE contract bridge.** Forms validate against the same schema the API enforces.
- **`packages/types` carries the OpenAPI-generated client types** so the frontend has compile-time API typing without running the backend at build time.

### `pnpm-workspace.yaml`
```yaml
packages:
  - "frontend"
  - "backend"
  - "packages/*"
```
(`ai-service` is Python; it's a sibling folder but not a pnpm workspace.)

### `turbo.json` task topology
- `build` depends on upstream `^build` (packages build before backend/frontend).
- `dev` is `persistent: true`, runs all three deployables in parallel.
- `lint`, `test`, `typecheck` fan out across every workspace.
- `db:generate`, `db:migrate`, `db:seed` are backend-scoped tasks.

---

## 2. Database Schema (Prisma)

Source of truth: `packages/db/prisma/schema.prisma`. Sketch below — phase 1 writes the full file.

```prisma
// Identity & profile

model User {
  id              String   @id @default(cuid())
  email           String   @unique  // non-null; phone-only users get a reserved synthetic address `<digits>@phone.ustozyordamchisi.uz` (avoids a nullable-email migration rippling through ~21 email-handling files)
  emailVerifiedAt DateTime?
  passwordHash    String?  // null for OAuth-only users
  googleId        String?  @unique
  phoneE164       String?  @unique
  phoneVerifiedAt DateTime?
  role            Role     @default(TEACHER)
  status          UserStatus @default(ACTIVE)
  authProvider    AuthProvider @default(EMAIL)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  deletedAt       DateTime?
  lastLoginAt     DateTime?

  profile         Profile?
  preferences     UserPreferences?
  integrations    UserIntegration[]
  sessions        Session[]
  refreshTokens   RefreshToken[]
  classrooms      Classroom[]    @relation("TeacherClassrooms")
  studentsCreated Student[]      @relation("StudentsCreated")
  activityLogs    ActivityLog[]

  @@index([role, status])
  @@index([deletedAt])
}

enum Role         { TEACHER  ADMIN  SUPERADMIN  STUDENT }
enum UserStatus   { ACTIVE  SUSPENDED  PENDING_VERIFICATION  DEACTIVATED }
enum AuthProvider { EMAIL  GOOGLE  PHONE }

model Profile {
  userId          String   @id
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  fullName        String
  avatarUrl       String?
  bio             String?
  subject         String?
  schoolName      String?
  experienceYears Int?
  uiLocale        Locale   @default(EN)
  theme           Theme    @default(LIGHT)
  accentColor     String?
  onboardingCompletedAt DateTime?
  updatedAt       DateTime @updatedAt
}

enum Locale { EN  RU  UZ }
enum Theme  { LIGHT  DARK  SYSTEM }

model UserPreferences {
  userId            String  @id
  user              User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  emailNotifications Json   @default("{}")
  pushNotifications  Json   @default("{}")
  classScribeConsent Boolean @default(false)
  classScribeConsentAt DateTime?
  // typed via a Zod schema in @app/zod-schemas; never read as `any`
}

// Integrations (replaces the JSON-blob UserProfile columns of the legacy schema)

model UserIntegration {
  id            String   @id @default(cuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  provider      IntegrationProvider
  externalId    String?
  encryptedTokens Bytes  // AES-GCM ciphertext of {accessToken, refreshToken, expiresAt}
  metadata      Json     @default("{}")
  isConnected   Boolean  @default(true)
  lastSyncAt    DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@unique([userId, provider])
  @@index([provider])
}

enum IntegrationProvider { GOOGLE_CALENDAR  EMAKTAB  GOOGLE_DRIVE }

// Auth sessions & refresh tokens (Redis is the source of truth for active sessions;
// these tables exist for audit and revocation across devices.)

model Session {
  id           String   @id @default(cuid())
  userId       String
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  userAgent    String?
  ipAddress    String?
  createdAt    DateTime @default(now())
  lastSeenAt   DateTime @default(now())
  revokedAt    DateTime?

  @@index([userId])
}

model RefreshToken {
  id           String   @id @default(cuid())
  userId       String
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  tokenHash    String   @unique          // SHA-256 of the actual token
  family       String                    // detects refresh-token reuse
  expiresAt    DateTime
  createdAt    DateTime @default(now())
  revokedAt    DateTime?
  replacedById String?

  @@index([userId])
  @@index([family])
}

// Classroom domain

model Classroom {
  id            String   @id @default(cuid())
  teacherId     String
  teacher       User     @relation("TeacherClassrooms", fields: [teacherId], references: [id], onDelete: Cascade)
  name          String
  subject       String
  gradeLevel    String?
  academicYear  String?
  schedule      Json?    // typed
  externalId    String?
  externalSource ClassroomSource?
  isActive      Boolean  @default(true)
  archivedAt    DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  deletedAt     DateTime?

  enrollments   Enrollment[]
  syllabusUnits SyllabusUnit[]
  assignments   Assignment[]
  gradeCategories GradeCategory[]
  learningStandards LearningStandard[]
  attendanceRecords AttendanceRecord[]
  studentNotes    StudentNote[]
  riskScores      RiskScore[]
  interventions   Intervention[]
  learningGoals   LearningGoal[]
  communicationLogs CommunicationLog[]

  @@index([teacherId, isActive])
  @@index([teacherId, deletedAt])
}

enum ClassroomSource { LOCAL  EMAKTAB  GOOGLE_CLASSROOM }

model SyllabusUnit {
  id          String   @id @default(cuid())
  classroomId String
  classroom   Classroom @relation(fields: [classroomId], references: [id], onDelete: Cascade)
  title       String
  description String?
  order       Int
  topics      SyllabusTopic[]

  @@index([classroomId, order])
}

model SyllabusTopic {
  id          String   @id @default(cuid())
  unitId      String
  unit        SyllabusUnit @relation(fields: [unitId], references: [id], onDelete: Cascade)
  title       String
  description String?
  order       Int
  assignments Assignment[]

  @@index([unitId, order])
}

model Student {
  id            String   @id @default(cuid())
  createdById   String
  createdBy     User     @relation("StudentsCreated", fields: [createdById], references: [id], onDelete: Cascade)
  linkedUserId  String?  // optional User account
  fullName      String
  email         String?
  phoneE164     String?
  parentEmail   String?
  parentPhoneE164 String?
  avatarUrl     String?
  externalId    String?
  externalSource ClassroomSource?
  isActive      Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  deletedAt     DateTime?

  enrollments   Enrollment[]
  grades        Grade[]
  attendanceRecords AttendanceRecord[]
  notes         StudentNote[]
  communicationLogs CommunicationLog[]
  riskScores    RiskScore[]
  standardMasteries StandardMastery[]
  interventions Intervention[]
  learningGoals LearningGoal[]

  @@index([createdById, isActive])
  @@index([linkedUserId])
}

model Enrollment {
  id            String   @id @default(cuid())
  classroomId   String
  studentId     String
  classroom     Classroom @relation(fields: [classroomId], references: [id], onDelete: Cascade)
  student       Student  @relation(fields: [studentId], references: [id], onDelete: Cascade)
  status        EnrollmentStatus @default(ACTIVE)
  enrolledAt    DateTime @default(now())
  droppedAt     DateTime?

  @@unique([classroomId, studentId])
  @@index([studentId, status])
}

enum EnrollmentStatus { ACTIVE  DROPPED  TRANSFERRED }

model Assignment {
  id            String   @id @default(cuid())
  classroomId   String
  classroom     Classroom @relation(fields: [classroomId], references: [id], onDelete: Cascade)
  topicId       String?
  topic         SyllabusTopic? @relation(fields: [topicId], references: [id], onDelete: SetNull)
  categoryId    String?
  category      GradeCategory? @relation(fields: [categoryId], references: [id], onDelete: SetNull)
  title         String
  description   String?
  type          AssignmentType
  maxScore      Int      @default(100)
  assignedAt    DateTime @default(now())
  dueAt         DateTime?
  isPublished   Boolean  @default(false)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  grades        Grade[]
  standards     AssignmentStandard[]

  @@index([classroomId, type])
  @@index([classroomId, dueAt])
}

enum AssignmentType { HOMEWORK  CLASSWORK  QUIZ  TEST  PROJECT }

model Grade {
  id            String   @id @default(cuid())
  studentId     String
  assignmentId  String
  student       Student  @relation(fields: [studentId], references: [id], onDelete: Cascade)
  assignment    Assignment @relation(fields: [assignmentId], references: [id], onDelete: Cascade)
  score         Int?
  feedback      String?
  syncStatus    SyncStatus @default(SYNCED)
  syncedAt      DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  changeLogs    GradeChangeLog[]

  @@unique([studentId, assignmentId])
  @@index([assignmentId, score])
  @@index([studentId, updatedAt])
}

enum SyncStatus { SYNCED  PENDING  ERROR }

// ... AttendanceRecord, StudentNote, CommunicationLog, GradeCategory,
//     LearningStandard, AssignmentStandard, StandardMastery, GradeChangeLog,
//     RiskScore, Intervention, LearningGoal, InterventionNote
// (Full file produced in Phase 1 — shapes mirror the legacy classroom.py /
//  intervention.py models with the following deltas:
//   - timestamps named `createdAt` / `updatedAt`, never plain `date`
//   - all FK relations have explicit `onDelete` policy
//   - every enum has SCREAMING_CASE values
//   - soft-delete via `deletedAt` on entities user can recover
//   - composite indexes on (classroomId, dueAt), (classroomId, type),
//     (studentId, updatedAt) added explicitly)

// Library, polymorphic resources

model LessonPlan {
  id            String   @id @default(cuid())
  ownerId       String
  classroomId   String?
  topicId       String?
  title         String
  subject       String
  gradeLevel    String?
  durationMinutes Int?
  language      Locale
  objectives    String[]
  materials     String[]
  activities    Json     // typed
  homework      String?
  boardPlan     String?
  imageUrl      String?  // R2 URL of visual board
  promptVersion String   // for reproducibility
  modelUsed     String
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  deletedAt     DateTime?

  @@index([ownerId, createdAt])
}

model Resource { /* worksheets / exercises — analogous to LessonPlan */ }
model Presentation { /* slide deck — analogous */ }
model Quiz { /* quizzes — analogous */ }

model LibraryFavorite {
  userId       String
  itemId       String
  itemType     LibraryItemType
  createdAt    DateTime @default(now())

  @@id([userId, itemId])
  @@index([userId, itemType])
}

enum LibraryItemType { LESSON_PLAN  RESOURCE  PRESENTATION  QUIZ }

// Calendar
model CalendarEvent { /* fields like legacy */ }
model CalendarCategory { /* … */ }

// Community
model Community { /* … */ }
model CommunityMembership { /* … */ }
model CommunityPost { /* … */ }
model PostVote { /* … */ }
model CommunityComment { /* … */ }
model SavedPost { /* … */ }

// ClassScribe (live-class)
model ClassSession {
  id            String   @id @default(cuid())
  teacherId     String
  classroomId   String?
  linkedLessonPlanId String?
  startedAt     DateTime
  endedAt       DateTime?
  durationSec   Int?
  audioFileKey  String?  // R2 key
  status        ClassSessionStatus @default(IN_PROGRESS)

  consents      ClassSessionConsent[]
  transcriptChunks TranscriptChunk[]
  bookmarks     SessionBookmark[]
  summaries     SessionSummary[]

  @@index([teacherId, startedAt])
}

enum ClassSessionStatus { IN_PROGRESS  COMPLETED  CANCELLED  FAILED }

model ClassSessionConsent {
  id            String   @id @default(cuid())
  sessionId     String
  session       ClassSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  studentId     String?      // null = teacher self-consent
  consentVersion String       // policy versioning
  acceptedAt    DateTime
  revokedAt     DateTime?
  ipAddress     String?
  userAgent     String?
}

model TranscriptChunk {
  id            String   @id @default(cuid())
  sessionId     String
  session       ClassSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  sequence      Int
  startMs       Int
  endMs         Int
  speakerLabel  String?
  text          String

  @@index([sessionId, sequence])
}

model SessionBookmark { /* timestamp + note */ }
model SessionSummary {
  id            String   @id @default(cuid())
  sessionId     String
  session       ClassSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  audience      SummaryAudience
  content       Json
  modelUsed     String
  promptVersion String
  createdAt     DateTime @default(now())

  @@unique([sessionId, audience])
}

enum SummaryAudience { TEACHER  STUDENT  PARENT }

// AI usage tracking
model AiUsageEvent {
  id            String   @id @default(cuid())
  userId        String?
  feature       String
  model         String
  promptVersion String?
  inputTokens   Int
  outputTokens  Int
  estimatedCostUsd Decimal @db.Decimal(10, 6)
  durationMs    Int
  success       Boolean
  errorCode     String?
  requestId     String   @unique
  createdAt     DateTime @default(now())

  @@index([userId, createdAt])
  @@index([feature, createdAt])
}

// System
model SystemSetting {
  key        String  @id
  value      Json
  updatedBy  String?
  updatedAt  DateTime @updatedAt
}

model ActivityLog {
  id        String   @id @default(cuid())
  actorId   String?
  action    String
  targetType String?
  targetId  String?
  details   Json     @default("{}")
  ipAddress String?
  createdAt DateTime @default(now())

  @@index([actorId, createdAt])
  @@index([action, createdAt])
}

model ContactMessage {
  id        Int      @id @default(autoincrement())
  name      String
  email     String
  subject   String?
  body      String
  isRead    Boolean  @default(false)
  createdAt DateTime @default(now())
}

model PhoneVerification {
  id          String   @id @default(cuid())
  phoneE164   String
  codeHash    String   // SHA-256 of 6-digit code (sufficient for short-TTL numeric OTP)
  expiresAt   DateTime
  attempts    Int      @default(0)
  verifiedAt  DateTime?
  usedAt      DateTime?
  createdAt   DateTime @default(now())

  @@index([phoneE164, expiresAt])
}

// ─── Admin & RBAC ──────────────────────────────────────────────────────────
// Granular permission model; see §14 for the canonical permission key list.

model Permission {
  key          String   @id          // e.g., "users:suspend"
  description  String
  category     String                 // "users" | "ai" | "settings" | "audit" | "support" | "ops" | "flags" | "content" | "gdpr"
  createdAt    DateTime @default(now())

  roles        RolePermission[]
  grants       AdminGrant[]
}

model RolePermission {
  role          Role
  permissionKey String
  permission    Permission @relation(fields: [permissionKey], references: [key], onDelete: Cascade)

  @@id([role, permissionKey])
  @@index([permissionKey])
}

// Time-limited grant; break-glass pattern. Required `reason`. Audit-logged on creation AND on use.
model AdminGrant {
  id            String   @id @default(cuid())
  granterId     String                          // who granted (SUPERADMIN)
  granter       User     @relation("AdminGrantsGiven", fields: [granterId], references: [id], onDelete: Restrict)
  granteeId     String                          // who received
  grantee       User     @relation("AdminGrantsReceived", fields: [granteeId], references: [id], onDelete: Cascade)
  permissionKey String
  permission    Permission @relation(fields: [permissionKey], references: [key], onDelete: Cascade)
  reason        String                          // required justification
  expiresAt     DateTime                        // hard cap, often ≤4h
  revokedAt     DateTime?
  createdAt     DateTime @default(now())

  @@index([granteeId, expiresAt])
  @@index([permissionKey])
}

// Immutable admin audit log. Append-only. 7-year retention for compliance.
// Distinct from ActivityLog (which logs user-level actions); this logs admin-side actions only.
model AdminAuditLog {
  id            String   @id @default(cuid())
  adminId       String
  admin         User     @relation("AdminAudits", fields: [adminId], references: [id], onDelete: Restrict)
  action        String                          // canonical key: "user.suspend", "user.impersonate.start"
  targetType    String?                         // "User" | "Classroom" | "Setting" | etc.
  targetId      String?
  before        Json?                           // pre-change state, sanitized
  after         Json?                           // post-change state, sanitized
  reason        String?                         // required for sensitive actions (impersonate, delete, force-logout)
  impersonating String?                         // userId being impersonated at action time, if applicable
  ipAddress     String
  userAgent     String
  requestId     String
  createdAt     DateTime @default(now())

  @@index([adminId, createdAt])
  @@index([action, createdAt])
  @@index([targetType, targetId])
  @@index([impersonating])
}

// Impersonation: an admin "logs in as" a user; hard 1-hour cap; full audit trail.
model ImpersonationSession {
  id             String   @id @default(cuid())
  impersonatorId String
  impersonator   User     @relation("ImpersonationsStarted", fields: [impersonatorId], references: [id], onDelete: Restrict)
  targetUserId   String
  targetUser     User     @relation("ImpersonationsReceived", fields: [targetUserId], references: [id], onDelete: Cascade)
  reason         String                         // required text
  startedAt      DateTime @default(now())
  endedAt        DateTime?                      // null until ended; auto-ended at expiresAt
  expiresAt      DateTime                       // hard 1-hour cap

  @@index([impersonatorId, startedAt])
  @@index([targetUserId, startedAt])
}

// Typed feature flags with rollout cohorts. Replaces legacy free-form SystemSetting JSON for feature toggles.
model FeatureFlag {
  key            String   @id                   // canonical key from @app/types union
  enabled        Boolean  @default(false)
  rolloutPercent Int      @default(0)           // 0..100; deterministic per-user hash
  rolloutCohort  Json?                          // optional filter: { role?: Role[], locale?: Locale[], minSignupAt?: Date, customSegment?: string }
  killSwitch     Boolean  @default(false)       // overrides everything → false. For emergencies.
  description    String
  updatedById    String?
  updatedBy      User?    @relation("FlagUpdates", fields: [updatedById], references: [id], onDelete: SetNull)
  updatedAt      DateTime @updatedAt
  createdAt      DateTime @default(now())
}

// Internal CRM-lite: notes pinned to a user by support/admin.
model UserNote {
  id        String   @id @default(cuid())
  userId    String                              // the user the note is about
  user      User     @relation("NotesAboutUser", fields: [userId], references: [id], onDelete: Cascade)
  authorId  String                              // the admin who wrote it
  author    User     @relation("NotesAuthored", fields: [authorId], references: [id], onDelete: Restrict)
  body      String
  isPinned  Boolean  @default(false)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([userId, isPinned, createdAt])
}

// GDPR / data-subject requests (Articles 15, 17, 20).
model DataSubjectRequest {
  id           String   @id @default(cuid())
  userId       String
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  kind         DSRKind                          // EXPORT | DELETE | RECTIFY
  status       DSRStatus @default(PENDING)
  requestedAt  DateTime @default(now())
  scheduledFor DateTime?                        // delete requests use a 30-day grace period
  completedAt  DateTime?
  resultFileKey String?                          // R2 key for export bundles
  handledById  String?
  handledBy    User?    @relation("DSRsHandled", fields: [handledById], references: [id], onDelete: SetNull)
  notes        String?

  @@index([userId, status])
  @@index([status, scheduledFor])
}

enum DSRKind   { EXPORT  DELETE  RECTIFY }
enum DSRStatus { PENDING  IN_PROGRESS  COMPLETED  CANCELLED  FAILED }

// Pre-computed daily rollups powering the admin dashboard without scanning the OLTP tables.
// A BullMQ job writes one row per day, idempotent on (date).
model DailyMetric {
  date        DateTime @id @db.Date
  data        Json                              // {dau, wau, mau, signups, activeClassrooms, aiCostUsd, aiCalls, aiTokensIn, aiTokensOut, errors, p95Ms, ...}
  computedAt  DateTime @default(now())
}

// Saved admin segments (e.g., "Inactive teachers in last 30d"). Power-user feature.
model AdminSavedView {
  id         String   @id @default(cuid())
  ownerId    String
  owner      User     @relation("SavedViews", fields: [ownerId], references: [id], onDelete: Cascade)
  kind       String                             // "users" | "audit" | "ai-usage" etc.
  name       String
  filterJson Json                               // typed elsewhere; admin UI shape
  isShared   Boolean  @default(false)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@index([ownerId, kind])
}
```

> The `User` model gains the corresponding back-relations: `adminGrantsGiven`, `adminGrantsReceived`, `adminAudits`, `impersonationsStarted`, `impersonationsReceived`, `flagUpdates`, `notesAboutUser`, `notesAuthored`, `dsrsHandled`, `savedViews`. Phase 1 wires these.

### Index strategy
- Every foreign key gets an index by default. Prisma does this when the relation is required; explicit `@@index` for nullable FKs.
- Compound indexes match the actual query patterns: `(teacherId, isActive)` for classroom lists, `(classroomId, dueAt)` for assignment timelines, `(userId, createdAt)` for AI usage charts.
- Soft-delete columns (`deletedAt`) get partial indexes via a Prisma `@@index([deletedAt])` (Postgres supports partial via raw SQL migration helpers when needed).

### Soft-delete strategy
- Use `deletedAt` on user-recoverable entities: User, Classroom, Student, LessonPlan, Resource, Presentation, Quiz.
- Other entities use `onDelete: Cascade` and are not soft-deleted.
- A NestJS interceptor adds `WHERE deletedAt IS NULL` to default queries via a Prisma extension; service code can opt out for admin views.

---

## 3. API Design

### URL conventions
- All API routes under `/api/v1/` (the version is in the URL). When `/v2` ships, both are served simultaneously for at least one minor cycle.
- Resource names plural and kebab-case-free: `/classrooms`, `/lesson-plans` (kebab is required only when the resource has a multi-word identifier).
- Standard verbs: `GET` (list/read), `POST` (create), `PATCH` (partial update), `PUT` (full replace; rarely used), `DELETE`.
- Sub-resources: `/classrooms/:id/students`, `/classrooms/:id/students/:studentId/grades`.

### Auth header strategy
- Bearer JWT: `Authorization: Bearer <access_token>`. Access token lifetime: 15 minutes.
- Refresh token: HttpOnly cookie `ta_refresh` (SameSite=Lax in production, Secure, path=`/api/v1/auth`). Used only by the refresh endpoint.
- CSRF: Lax SameSite + double-submit token cookie `ta_csrf` + `X-CSRF-Token` header on non-GET. CSRF disabled for routes authenticated only by Bearer header (mobile, future SDK).
- Internal-service auth (NestJS → FastAPI AI): `X-Internal-Token` header with a 64-byte shared secret rotated quarterly. Optional mTLS once both services run on Fly.io's private 6PN network.

### Pagination
- Cursor-based by default: `?limit=20&cursor=eyJpZCI6Ii4uLiJ9` (base64 JSON `{id, sortValue}`).
- Response envelope:
  ```json
  {
    "data": [...],
    "pageInfo": { "hasNext": true, "nextCursor": "...", "limit": 20 }
  }
  ```
- Reserved query params: `limit`, `cursor`, `sort`, `q`, `filter[…]`.
- Hard upper bound `limit=100`; default 20.

### Error format (RFC 7807-aligned, with our extensions)
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "score must be between 0 and the assignment's maxScore",
    "details": [
      { "path": ["score"], "code": "OUT_OF_RANGE", "min": 0, "max": 100 }
    ],
    "requestId": "01HJX9...",
    "documentationUrl": "https://docs.ustoz-yordamchisi.uz/errors/VALIDATION_ERROR"
  }
}
```
- HTTP status is the transport-level signal; `error.code` is the application-level signal.
- Error codes are `SCREAMING_SNAKE_CASE`, defined as a TypeScript union in `@app/types`.
- `requestId` is the ULID generated by the request-id middleware; clients must surface it in support contacts.

### Responses
- Successful list: `{ "data": [...], "pageInfo": {...} }`
- Successful single: the object directly (no `{ "data": ... }` wrap for non-collection responses).
- Mutations: return the mutated resource (the FE optimistically updates, then reconciles).

### OpenAPI generation
- NestJS `@nestjs/swagger` generates the spec at build time.
- `openapi-typescript` consumes it and produces `packages/types/src/api/*.ts`.
- The web app imports those types — compile-time API contract enforcement.

---

## 4. Module Boundaries

Independent modules (one team-owner each, even in solo mode they are isolated):

1. **auth** — registration, login, refresh, password reset, Google OAuth, phone verification.
2. **users** — profile, preferences, integrations.
3. **classrooms** — classroom CRUD, enrollment, syllabus.
4. **gradebook** (umbrella for assignments + grades + grade categories + grade-change log).
5. **attendance** + **student-notes** + **communication-logs** (share Student/Classroom; thin module each).
6. **interventions** — risk scoring, intervention CRUD, learning goals.
7. **ai-content** — lesson-plans, resources, presentations, quizzes (all stored differently but share the AI gateway).
8. **library** — query layer over the four content models + favorites.
9. **calendar** — events, categories, Google sync via integrations.
10. **community** — communities, posts, comments, votes, saves.
11. **class-scribe** — sessions, consents, transcripts, summaries.
12. **files** — R2 signed URLs, virus-scan webhook hook.
13. **notifications** — email (Resend), SMS (Eskiz), push later.
14. **jobs** — BullMQ producer/worker host module.
15. **realtime** — Socket.io gateway, presence, room semantics.
16. **ai-gateway** — typed client to the Python FastAPI service.
17. **admin** — production-grade admin panel; structured as sub-modules: `admin/dashboard`, `admin/users` (search, segment, lifecycle, GDPR), `admin/impersonation` (token-based with hard 1-hour cap), `admin/audit` (immutable log + export), `admin/permissions` (role↔permission mapping + time-limited grants), `admin/flags` (typed feature flags with cohort rollout), `admin/content` (moderation queue), `admin/ai` (cost dashboard + per-feature breakdown + retry), `admin/ops` (queue health from BullMQ, slow queries via `pg_stat_statements`, cache management), `admin/support` (notes, quick actions), `admin/gdpr` (export/delete with grace period), `admin/exports` (streamed CSV/Parquet). Full design in §14.

### Cross-module rules
- Modules talk to each other only through their public service classes (exported from `index.ts`). No reaching into `*.repository.ts` from another module.
- The DB is a shared resource but **only one module writes to a given table** (rule enforced via code review, with `@WriteOwner('classrooms')` decorator on services for documentation; future automation possible).
- Tests do not span modules. End-to-end Playwright tests do.

---

## 5. Shared Packages

| Package | Purpose | Consumers |
|---|---|---|
| `@app/types` | OpenAPI-derived types, domain enums, AI contract types | frontend, backend, ai-service (via codegen) |
| `@app/zod-schemas` | Hand-written Zod schemas for forms + boundary validation | frontend, backend |
| `@app/ui` | shadcn primitives + brand wrappers + Tailwind preset | frontend, future admin app |
| `@app/config` | Shared ESLint, Prettier, TS, Tailwind configs | all |
| `@app/observability` | OpenTelemetry init, pino logger factory, Sentry helpers | frontend, backend |

> **Note on Prisma**: in earlier drafts of this plan, Prisma lived in a `@app/db` package. We've collapsed it into `backend/prisma/` because (a) only the backend ever consumed it, and (b) circular-dependency edge cases between `@app/db` ↔ `@app/types` are annoying. If a second consumer (e.g., an admin worker) ever needs the Prisma client, we promote it back to a package at that time.

The AI service consumes `@app/types` indirectly: a code-generation step in CI emits a Python `pydantic` model file from the same Zod schemas via [`zod-to-json-schema`](https://github.com/StefanTerdell/zod-to-json-schema) → `datamodel-codegen`. Phase 5 wires this.

### Build-order dependency chain

Because `packages/types/src/api/*.ts` is generated from the backend's OpenAPI spec, the build order is non-trivial. Turborepo task topology enforces it:

```
packages/zod-schemas:build ─┐
packages/config:build       ─┼─► backend:build ─► backend:openapi:emit ─► packages/types:codegen ─► frontend:typecheck ─► frontend:build
packages/observability:build─┘                                          ─► ai-service:codegen
```

Concretely, three tasks must run in this order:

1. **`backend#openapi:emit`** — boots NestJS with `NEST_BUILD_OPENAPI=1`, writes `backend/openapi.json`, exits 0. Implemented as a branch in `main.ts` that skips `app.listen()`.
2. **`@app/types#codegen`** — runs `openapi-typescript backend/openapi.json -o packages/types/src/api/index.ts`. `dependsOn: ["backend#openapi:emit"]` in `turbo.json`.
3. **`frontend#build` and `frontend#typecheck`** — both `dependsOn: ["@app/types#codegen"]`.

CI runs a **drift check**: regenerate `packages/types/src/api/` and fail if `git diff --exit-code` reports changes. This forces every API change to update committed types in the same PR. Phase 13 wires the drift gate.

For the Python AI service, the analogous chain is `@app/zod-schemas#build` → `ai-service:codegen` (pydantic models from JSON Schema). It runs in parallel with the TypeScript chain.

---

## 6. AI Service Contract

### Why a separate service
- Python has the best Gemini SDK ergonomics (streaming, prompt caching, file handling).
- NestJS is bad at long-running streams under load; Python's `anyio` + ASGI is well-suited.
- Isolation: AI failures don't kill the rest of the API.
- Cost: AI service can scale independently and run on cheaper machines (CPU-bound serialization, not the API's mixed load).

### Transport
- HTTP/2 over private 6PN (Fly.io). Public path goes via the API as a proxy when end-users need streaming; backend-to-backend uses internal endpoints.

### Endpoints

```
POST /v1/lesson-plan           # blocking
POST /v1/lesson-plan/stream    # SSE
POST /v1/lesson-plan/refine
POST /v1/visual-board
POST /v1/resource
POST /v1/presentation
POST /v1/presentation/slides   # streamed per-slide

POST /v1/rubric
POST /v1/assess-work
POST /v1/batch-analysis

POST /v1/analyze-class
POST /v1/analyze-student
POST /v1/parent-message
POST /v1/morning-briefing

POST /v1/transcription/start   # session bootstrap (returns a session token)
POST /v1/transcription/chunk   # binary audio chunk
POST /v1/transcription/end
POST /v1/summary/teacher
POST /v1/summary/student

POST /v1/intervention-suggestions
POST /v1/learning-goals

GET  /v1/health
GET  /v1/usage/estimate        # pre-call cost preview
```

### Request shape
```json
{
  "userId": "ulid",        // for cost attribution
  "language": "uz",
  "promptVersion": "v3",   // pinned by caller
  "model": "auto",         // or "gemini-3-flash-preview" / "gemini-3-pro-preview"
  "input": { /* per-endpoint */ },
  "context": { /* optional classroom context */ },
  "options": {
    "stream": false,
    "maxOutputTokens": 4096,
    "temperature": 0.7,
    "cacheControl": "ephemeral"
  }
}
```

### Response shape (non-streaming)
```json
{
  "data": { /* typed per endpoint */ },
  "meta": {
    "model": "gemini-3-flash-preview",
    "promptVersion": "v3",
    "inputTokens": 1234,
    "outputTokens": 567,
    "estimatedCostUsd": "0.000456",
    "durationMs": 4321,
    "requestId": "01HJX9..."
  }
}
```

### Streaming (SSE)
```
event: token
data: {"text": "Lesson"}

event: token
data: {"text": " plan"}

event: meta
data: {"inputTokens": 1234, "outputTokens": 567, ...}

event: done
data: {"requestId": "..."}
```

### Errors
- Same envelope as NestJS (`{ error: { code, message, details, requestId } }`).
- Specific codes: `AI_UPSTREAM_TIMEOUT`, `AI_RATE_LIMITED`, `AI_INVALID_OUTPUT`, `AI_CONTENT_FILTERED`, `AI_BUDGET_EXCEEDED`.

### Auth
- `X-Internal-Token` header with the shared secret. The token rotates quarterly; the NestJS `AiGatewayModule` reads the active secret from env, retries once on 401 (to handle in-flight rotation).
- For end-user streaming we proxy through NestJS, which signs each request with the active internal token.

### Retry & circuit
- The Python service retries upstream Gemini calls up to **3 times** with exponential backoff (200ms, 800ms, 2000ms) for `429`, `503`, and connection errors.
- NestJS treats AI service failures as transient *only* for idempotent endpoints; non-idempotent (e.g., transcription/end) fail immediately and a BullMQ job retries.

### Prompt versioning
- Every prompt template is a function `def render(input) -> str` in `apps/ai/app/services/prompts/<feature>/<version>.py`.
- Active version mapping is in `apps/ai/app/services/prompts/registry.py`. Promotion is a code change, not a runtime toggle.
- `AiUsageEvent.promptVersion` records what version actually ran.

---

## 7. Real-Time Architecture

### Why Socket.io + Redis adapter
- Native WebSockets can't fan out to multi-node deploys without a custom pub/sub layer; Socket.io's Redis adapter gives this for free.
- Browser reconnection, room semantics, and ack patterns are built-in.
- At our peak (1k concurrent ClassScribe sessions), a single Socket.io node can handle the load, but we need at least N+1 for HA.

### Connection model

```
                  ┌────────────────────────────────┐
                  │  Browser (Next.js)              │
                  │  socket.io-client               │
                  └──────────────┬─────────────────┘
                                 │ wss (auth via short-lived
                                 │       socket-token from /auth/ws)
                                 ▼
                  ┌────────────────────────────────┐
                  │  NestJS Gateway                 │
                  │  @WebSocketGateway              │
                  │  + JwtAuthGuard                 │
                  └──────────────┬─────────────────┘
                                 │
                          Redis pub/sub
                                 │
            ┌────────────────────┴──────────────────┐
            ▼                                       ▼
     ┌──────────────┐                        ┌──────────────┐
     │ Other API     │                        │ Worker        │
     │ nodes         │                        │ (BullMQ)      │
     └──────────────┘                        └──────────────┘
```

### Rooms / namespaces
- Namespaces: `/scribe`, `/presence`, `/notifications`.
- Rooms:
  - `scribe:session:<sessionId>` — all participants in a class session.
  - `user:<userId>` — single user across devices (for notifications, presence pings).
  - `org:<orgId>` (future, when multi-tenant).

### Auth handshake
- The HTTP API exposes `POST /api/v1/auth/socket-token` → returns a short-lived (60s) signed token.
- Socket.io connection sends it in `auth.token`. The gateway verifies and joins `user:<userId>` automatically.
- Joining a `scribe:session:*` room requires a `joinSession({sessionId})` event; the gateway checks ownership/consent before ack.

### Presence
- A `user:<userId>` room with adapter-aware `serverSideEmit` reports online state. Lightweight: TTL-keyed Redis SET of `user:<userId>:devices` cleared by Socket.io disconnect.

### Backpressure
- Audio chunks for transcription are rate-limited by sequence number; the gateway drops chunks older than the latest sequence + a 5-chunk window. The Python service is the only one that buffers.

---

## 8. Auth Architecture

### Frontend: Auth.js v5
- Handles Google OAuth flow end-to-end on Next.js; exchanges Google ID-token for our backend's `/auth/google/exchange` endpoint, which mints our access + refresh. Google sign-up/sign-in is offered on both `/login` and `/register`.
- Two Credentials providers establish a session identically: `credentials` (email + password) and `phone` (phone + OTP, whose `authorize` calls `/auth/phone/complete`). Phone and email auth share one session/JWT shape downstream.
- Stores our access token in memory only (React context); refresh lives in an HttpOnly cookie set by the API.
- Server Components read auth via `auth()` from `next-auth` (re-exporting our session shape).

### Backend: Passport JWT + custom local strategy
- **Local strategy**: email + password (Argon2id, parameters `m=64 MiB, t=3, p=4`).
- **JWT strategy**: validates `Bearer` access tokens. Access token is HS256 (we move to RS256 only when we have an external SDK consumer).
- **Refresh strategy**: validates the refresh-token cookie, hashed against `RefreshToken.tokenHash`. Implements **refresh-token rotation** with reuse detection: each refresh issues a new token and revokes the old one; using a revoked token marks the entire `family` revoked (force-logout on theft).
- **Google strategy** (server-side companion to Auth.js): receives an ID-token from the FE, verifies signature against Google JWKS, links or creates the user.
- **Phone OTP (passwordless)**: a two-step flow that does *not* use a Passport strategy. `POST /auth/phone/start { phoneE164 }` issues a 6-digit code (SHA-256-hashed in `PhoneVerification`, 5-min TTL, 5-attempt cap, 1/min throttle) and sends it via the **Eskiz SMS pipeline** (`SmsService` → `auth-code` template → BullMQ; dev-logs the code when `ESKIZ_*` env is unset). `POST /auth/phone/complete { phoneE164, code, fullName? }` consumes-and-burns the code, then logs in an existing phone user or — when `fullName` is supplied — registers a new one, minting the same access + refresh tokens as email login. Both endpoints are `@Public`.

### Token model
- Access token (15 min), signed payload:
  ```json
  { "sub": "userId", "role": "TEACHER", "sid": "sessionId",
    "iat": ..., "exp": ..., "iss": "api.ustoz", "aud": "web" }
  ```
- Refresh token (30 d), opaque, stored hashed in DB, kept in Redis with TTL for fast revocation lookup.

### RBAC (roles → permissions, granular)

Roles are bundles of fine-grained permissions, not opaque labels. The legacy "is this user admin?" check is replaced with `@RequirePermission('users:suspend')`, which is harder to mis-apply and is auditable.

- **Roles** (4 application roles + 5 admin sub-roles):
  - Application: `TEACHER`, `STUDENT`
  - Admin tiers: `SUPPORT`, `OPS`, `PRODUCT_VIEWER`, `SECURITY`, `ADMIN`, `SUPERADMIN`
- **Permissions** are stable string keys in `@app/types`, namespaced by domain: `users:read`, `users:suspend`, `users:delete`, `users:impersonate`, `ai:view_costs`, `ai:retry_jobs`, `settings:read`, `settings:write`, `flags:write`, `audit:read`, `audit:export`, `content:moderate`, `ops:queue_admin`, `ops:cache_admin`, `gdpr:export`, `gdpr:delete`. Full canonical list lives in §14.
- **RolePermission** table maps role → permission keys. Seeded in Phase 1. `SUPERADMIN` is hard-coded to bypass the check (the only role that does).
- **`@RequirePermission('users:suspend')`** decorator + `PermissionGuard` is the standard enforcement on every admin/sensitive route. Generic `@Roles(...)` is reserved for the application roles (`TEACHER` etc.); for admin routes use permissions.
- **Resource-scoped ownership** (teacher owns *this* classroom) lives in domain services, not guards — guards do permissions, services do ownership.
- **Time-limited grants** (`AdminGrant` table): a `SUPERADMIN` can grant a specific permission to a specific user for a bounded window (e.g., 4 hours) with a required `reason` string. The `PermissionGuard` checks both the role's permanent bundle AND any non-expired grants. This is the break-glass pattern.
- **Impersonation** is a permission (`users:impersonate`), not a role. See §14 for full design.

### Session model
- Redis keys:
  - `sess:<sessionId>` → `{ userId, createdAt, lastSeenAt }`, TTL 30 d sliding.
  - `user:<userId>:sessions` → SET of sessionIds.
  - `refresh:<tokenHash>` → `{ userId, sessionId, family, expiresAt }`, TTL = expiresAt.
- DB is the audit/recovery store; Redis is the runtime store.

### CSRF
- Used only by browser flows that authenticate via cookie (the refresh endpoint).
- Bearer-authenticated requests are CSRF-exempt by design.

### Mobile auth variants

The cookie-based refresh flow above is web-only. Mobile clients (future Flutter app, third-party SDK consumers) cannot reliably hold HttpOnly cookies and prefer tokens in JSON response bodies for secure-storage handoff (iOS Keychain / Android Keystore via `flutter_secure_storage`). Two additive endpoints expose the same token model via JSON body:

```
POST /api/v1/auth/mobile/login
  body:    { email, password }                       OR    { googleIdToken }
  headers: X-Client: mobile
  returns: { accessToken, refreshToken, expiresIn, user }

POST /api/v1/auth/mobile/refresh
  body:    { refreshToken }
  headers: X-Client: mobile
  returns: { accessToken, refreshToken, expiresIn, user }

POST /api/v1/auth/mobile/logout
  body:    { refreshToken }
  returns: 204
```

Properties:
- **Same crypto and same token model** as the web flow. Argon2id passwords, identical JWT signing, identical `RefreshToken` rotation with family-based reuse detection.
- **No cookies set** on the mobile path; no `Set-Cookie` headers at all.
- **CSRF-exempt** because no ambient credentials. Clients must explicitly include the refresh token in the body.
- **`X-Client: mobile`** header is required and used for telemetry, throttler bucket selection, and to prevent web clients from accidentally calling these endpoints.
- **Same rate limits** as web auth (`auth` throttler bucket — 10 req/min/IP).
- **Reuse detection** still revokes the entire refresh-token family on replay; mobile clients must handle 401 `REFRESH_TOKEN_REUSED` by forcing a fresh login.
- **OAuth flow for mobile**: the mobile app obtains a Google ID-token via the platform SDK (Google Sign-In), POSTs it to `/auth/mobile/login` with `{googleIdToken}`. The backend verifies against Google's JWKS using the existing Google strategy; no browser redirect involved.

Implementation lives in `backend/src/modules/auth/services/mobile-auth.service.ts`, sharing all underlying services (password hashing, refresh-token issuance/rotation, Google verification) with the cookie-based controller. The two surfaces differ only in delivery — JSON body vs. cookie.

---

## 9. Frontend Data Layer

### TanStack Query setup
- One `QueryClient` at the root, default options:
  - `staleTime: 30_000`
  - `gcTime: 5 * 60_000`
  - `retry: (count, err) => err.status >= 500 && count < 2`
  - `refetchOnWindowFocus: true`
- Hydration via `HydrationBoundary` in App Router; Server Components prefetch with `queryClient.prefetchQuery`.

### Query key convention
- `[domain, scope, params]` arrays, e.g. `['classrooms', 'list', { teacherId }]`, `['classroom', classroomId, 'gradebook']`.
- Helper factory in `apps/web/src/lib/query-keys.ts` to avoid stringly-typed keys.

### Mutation patterns
- **Optimistic** for ergonomic actions: grade entry, attendance toggle, favorite/save.
- **Pessimistic** for AI actions (long-running, BullMQ-backed): show "queued" → poll job status or subscribe to a Socket.io event.
- All mutations invalidate the smallest set of keys; an explicit `invalidatesOn` map per mutation keeps cache invalidation grep-able.

### Error handling
- API errors thrown as a typed `ApiError` class. A top-level `QueryClient` `onError` pipes them to a toast system (Sonner).
- 401 → context-aware: silent refresh if we have a refresh token; otherwise force re-login.
- 403 → toast + nothing (don't redirect; the user opened a page they shouldn't see).
- 5xx → "Something went wrong. Reference: requestId. Try again."

### Zustand
- UI-only state (sidebar collapsed, theme, ephemeral form state). **Never duplicates server state.**

---

## 10. Error Handling Strategy

### Backend
- One `HttpExceptionFilter` catches everything, normalizes to the error envelope (§3).
- `BusinessException` class extends `HttpException`, used by services for domain errors with a stable `code`.
- Validation errors via Zod pipe → `VALIDATION_ERROR` code with structured `details`.
- Unhandled exceptions → `INTERNAL_ERROR` with the request ID; Sentry captures the original stack.

### Frontend
- Three layers of React error boundaries:
  1. **Root** (in `app/layout.tsx`) — last-resort UI, full-page "we're working on it".
  2. **Section** (per route group: `(app)/dashboard/error.tsx`, etc. via Next.js convention).
  3. **Feature** (around each lazy-loaded feature, displays the feature name).
- All boundaries report to Sentry. Each renders a "Reference: requestId" so support can find logs.

### User-facing messages
- All in `next-intl` JSON files under `error.<code>` keys.
- Fallback to the API-provided `message` if no translation exists for the code.

---

## 11. Observability

### What gets traced
- Every HTTP request (auto via `@opentelemetry/instrumentation-http`).
- DB queries (Prisma instrumentation).
- Outbound HTTP (`undici` instrumentation): NestJS → AI service, → Resend, → R2, → Google.
- BullMQ jobs (manual span around `process()`).
- Socket.io events (manual span around `joinSession`, `audioChunk`).

### What gets logged
- `pino` JSON logs, fields: `level`, `time`, `requestId`, `userId`, `module`, `msg`, plus context-specific keys.
- No PII in logs. Email addresses are hashed with a per-deployment salt before logging if needed.

### What gets measured (custom metrics)
- `ai_request_duration_ms{feature, model, status}` (histogram).
- `ai_tokens_consumed{feature, kind}` where kind ∈ {input, output} (counter).
- `ai_estimated_cost_usd{feature}` (counter).
- `bullmq_job_duration_ms{queue, status}` (histogram).
- `bullmq_dead_letter_total{queue, reason}` (counter).
- `scribe_active_sessions` (gauge).
- `scribe_audio_chunk_drop_total` (counter).
- `db_pool_in_use{database}` (gauge, from Prisma metrics).

### Where it goes
- Traces → Grafana Tempo (free tier, 14-day retention).
- Metrics → Grafana Mimir (Prometheus-compatible).
- Logs → Grafana Loki.
- Errors → Sentry (separate from Grafana; better stack-trace UX).

### Alerts (initial)
- `5xx_rate` > 1% over 5m → PagerDuty/email.
- `p95_ai_request_duration_ms` > 30s sustained 10m → warn.
- `bullmq_dead_letter_total` > 0 over 5m → warn.
- `ai_estimated_cost_usd` > $50/hour → warn.
- DB pool saturation > 80% sustained 5m → warn.

---

## 12. Security Baseline

### OWASP Top 10 coverage map
| Risk | Mitigation |
|---|---|
| A01 Broken access control | RolesGuard + service-level ownership checks + integration test per endpoint |
| A02 Cryptographic failures | Argon2id passwords, AES-GCM for stored OAuth tokens, TLS 1.2+ on Fly.io edge |
| A03 Injection | Prisma parameterized queries; no raw SQL except in named migrations |
| A04 Insecure design | This document, the threat-model exercise in Phase 21 |
| A05 Security misconfiguration | Helmet middleware, env validation on boot (Zod), least-privilege R2 keys |
| A06 Vulnerable components | Renovate weekly; `pnpm audit` gates CI |
| A07 Identification & auth failures | Refresh-token rotation with reuse detection, rate limit on /auth |
| A08 Software & data integrity | Signed deploy artefacts (Fly.io), SHA-256-pinned Docker base images |
| A09 Logging & monitoring | §11 observability; security events go to a dedicated `auth_audit` log stream |
| A10 SSRF | No user-supplied URLs are fetched server-side; if added, allowlist of hosts |

### Concrete controls
- **Rate limiting**: `@nestjs/throttler` with Redis store. Default 60 req/min/IP. `/auth/*` 10 req/min/IP. AI endpoints 30 req/min/userId.
- **Helmet**: CSP with strict-dynamic, no inline scripts (Next.js handles via `<Script>` nonce).
- **CORS**: env-driven allowlist; never `*`.
- **CSRF**: Lax SameSite + double-submit, but only on cookie-authenticated routes.
- **Input validation**: Zod everywhere at the boundary.
- **Secret management**: Fly.io secrets; never in env files in repo; `.env.example` shows the variable names only.
- **Dependency audit**: `pnpm audit --audit-level=high` blocks CI; weekly Renovate PRs.
- **Container security**: Distroless base for the API in production builds; non-root user.

---

## 13. Deployment Topology

### Provider split (each provider does exactly one thing)

| Job | Provider | Free tier? | Production tier |
|---|---|---|---|
| Postgres | **Supabase** (managed Postgres only — no Auth/Storage/Realtime/Edge Fns) | Yes — 500MB DB, 2GB egress | $25/mo Pro: daily backups + 7-day PITR + no pausing |
| Redis | **Upstash Redis** (serverless) | Yes — 10k cmd/day | Pay-per-request, ~$10/mo at launch |
| Compute (containers) | **Fly.io** | Hobby plan ~$5/mo | Pay-per-machine; ~$30–60/mo at launch |
| File storage | **Cloudflare R2** | Yes — 10GB + 1M ops/mo | Zero egress; pennies/GB beyond free |
| Email | **Resend** | Yes — 3k/mo | $20/mo for 50k |

We deliberately reject:
- **Self-hosted Postgres on a VPS** — solo founders lose data. Pick managed.
- **Supabase Auth / Realtime / Storage** — we own those surfaces. Supabase is purely a Postgres provider for us; this keeps zero lock-in (it's still vanilla Postgres, portable to anywhere).
- **Fly.io Postgres** — known durability issues; use it only for stateless compute.
- **Redis on Fly.io** — Upstash's serverless model is cheaper and zero-ops.

### Regions
- **Phase 1 (launch)**: single region `fra` (Frankfurt) for Fly compute — best p50 latency to Uzbekistan within Fly.io's footprint. ~200 ms RTT to Tashkent.
- Supabase Postgres in `aws-eu-central-1` (Frankfurt) — co-located with Fly compute (~5ms intra-region).
- Upstash Redis in `eu-central-1` (Frankfurt) — same.
- **Phase 2 (when traffic justifies)**: add `iad` (Virginia) for compute. Supabase supports read replicas in additional regions on the Team tier ($599/mo) — defer until revenue justifies.
- **Multi-region readiness**: Postgres stays single primary; Redis stays single-region (Socket.io adapter assumes one); the AI service can be regional (stateless).

### Services

```
Supabase project: teacher-assistant-prod   (Postgres 16, aws-eu-central-1)
                                            — Supavisor pooler @ :6543 (transaction mode, app traffic)
                                            — Direct connection @ :5432 (migrations only)

Upstash Redis:    teacher-assistant-prod   (eu-central-1, TLS, 256MB)

Fly apps:
  ta-frontend    (Next.js standalone)      — 2× shared-cpu-2x, autoscale
  ta-backend     (NestJS API)              — 2× shared-cpu-2x, autoscale
  ta-worker      (BullMQ workers)          — 1× shared-cpu-2x, scale by queue depth
                  (same Docker image as ta-backend, different CMD)
  ta-ai          (Python FastAPI)          — 2× shared-cpu-2x, autoscale
```

### Scaling rules
- **Frontend (Fly)**: autoscale min 2, max 6, CPU > 70% 1m trigger.
- **Backend (Fly)**: min 2, max 8, same trigger.
- **AI (Fly)**: min 2, max 6, *concurrency* trigger at 20 (long-lived streams).
- **Worker (Fly)**: min 1, max 4, BullMQ depth > 50 trigger (custom metric).
- **Postgres (Supabase)**: vertical scaling via tier upgrade. Connections always go through Supavisor (transaction mode) at port 6543 with `?pgbouncer=true&connection_limit=1`. Prisma migrations use the direct port 5432 URL via `DIRECT_URL` (prepared statements break in transaction-mode pooling).
- **Redis (Upstash)**: scales automatically; no action needed until ~1M cmd/day.

### Deploy pipeline (GitHub Actions)
1. PR opens → CI runs lint/typecheck/test/build matrix.
2. PR labeled `preview` → `flyctl deploy --app ta-frontend-pr-<n>` (and backend, ai).
3. Merge to `main` → blue-green via Fly's `release_command` running migrations once, then rolling deploy.
4. Tag `v1.x.y` → production deploy with `--strategy=bluegreen`.

### Database migrations
- `pnpm --filter backend prisma migrate deploy` runs as a Fly release command for `ta-backend`. The release script **must use `DIRECT_URL`** (port 5432 direct connection), not the pooled `DATABASE_URL` — `prisma migrate` uses prepared statements and advisory locks that PgBouncer transaction-mode pooling breaks.
- Application traffic uses `DATABASE_URL` (Supavisor pooler, port 6543).
- Migration must be backwards-compatible (expand → migrate → contract pattern). Destructive changes follow a multi-deploy expand/contract.

---

## 14. Admin Panel Architecture

The admin panel is **first-class product surface**, not a CRUD afterthought. It is the operational core that support, ops, product, and security teams use daily. This section defines its design with the same rigor as the public-facing app.

### 14.1 Personas the admin panel serves

Each persona has different needs. The UI surfaces the right tools for the persona via permissions; the underlying API is shared.

| Persona | What they need from the admin panel |
|---|---|
| **Support agent** | Look up a user fast; reset password; resend verification; impersonate (with watermark); read user timeline; add internal notes; handle GDPR requests. |
| **Operations / SRE** | Live system health; BullMQ queue depth and dead-letter triage; slow-query insight; cache management; manual job retry; force-drain a queue; restart workers. |
| **Product manager** | Dashboard with DAU/WAU/MAU, signup funnel, feature adoption, cohort retention, geographic split. Read-only access to most data. |
| **Security / Compliance** | Immutable audit log; PII access log; suspicious activity alerts; permission audit (who has what, who granted what to whom); GDPR queue. |
| **Finance / Founder** | AI cost dashboard by feature/model/user; trend charts; per-tier user counts; revenue (once payments ship). |
| **Engineering on-call** | Same as Ops, plus feature-flag kill switches, prompt-version pinning, ability to force a regeneration of `DailyMetric`. |

### 14.2 Permission catalog (canonical list)

These are the only permission keys allowed in code. Add new ones via a Phase 1 migration; the seed enforces idempotency. Each permission carries a **risk tier** that the audit log uses for retention and alert routing.

| Key | Category | Risk tier | Default roles |
|---|---|---|---|
| `users:read` | users | low | SUPPORT, OPS, PRODUCT_VIEWER, SECURITY, ADMIN, SUPERADMIN |
| `users:suspend` | users | medium | SUPPORT, ADMIN, SUPERADMIN |
| `users:role_change` | users | high | ADMIN, SUPERADMIN |
| `users:delete` | users | critical | SUPERADMIN |
| `users:impersonate` | users | critical | SUPPORT (gated), SUPERADMIN |
| `users:force_logout` | users | medium | SUPPORT, ADMIN, SUPERADMIN |
| `users:reset_password` | users | medium | SUPPORT, ADMIN, SUPERADMIN |
| `users:export_data` | users | medium | ADMIN, SUPERADMIN |
| `ai:view_costs` | ai | low | OPS, PRODUCT_VIEWER, ADMIN, SUPERADMIN |
| `ai:retry_jobs` | ai | medium | OPS, ADMIN, SUPERADMIN |
| `ai:override_budget` | ai | high | ADMIN, SUPERADMIN |
| `settings:read` | settings | low | every admin role |
| `settings:write` | settings | high | ADMIN, SUPERADMIN |
| `flags:read` | flags | low | every admin role |
| `flags:write` | flags | high | ADMIN, SUPERADMIN |
| `flags:killswitch` | flags | critical | ADMIN, SUPERADMIN, OPS (gated) |
| `audit:read` | audit | low | SECURITY, ADMIN, SUPERADMIN |
| `audit:export` | audit | medium | SECURITY, ADMIN, SUPERADMIN |
| `content:moderate` | content | medium | SUPPORT, ADMIN, SUPERADMIN |
| `ops:queue_admin` | ops | medium | OPS, ADMIN, SUPERADMIN |
| `ops:cache_admin` | ops | medium | OPS, ADMIN, SUPERADMIN |
| `ops:db_inspect` | ops | low | OPS, ADMIN, SUPERADMIN |
| `gdpr:export` | gdpr | medium | SUPPORT, SECURITY, ADMIN, SUPERADMIN |
| `gdpr:delete` | gdpr | critical | SECURITY, ADMIN, SUPERADMIN |
| `support:notes_write` | support | low | SUPPORT, ADMIN, SUPERADMIN |
| `grants:create` | admin | critical | SUPERADMIN |

`SUPERADMIN` bypasses all permission checks; the role is reserved for 2-4 people max and rotates yearly.

### 14.3 Impersonation design

Impersonation is the single highest-risk feature in the admin panel. It is built with extreme care.

**Lifecycle:**

1. Admin clicks "Impersonate" on a user. UI requires a **reason** (free text, ≥10 chars) and warns "this is audit-logged."
2. Backend `POST /api/v1/admin/impersonation/start` with `{targetUserId, reason}`:
   - Checks `users:impersonate` permission.
   - Refuses if target is `SUPERADMIN` (no impersonation of root accounts).
   - Refuses if admin is already impersonating someone (must end first).
   - Creates `ImpersonationSession` row with `expiresAt = now + 1 hour`.
   - Mints a special access token with extra claims: `{ sub: targetUserId, impersonator: adminId, impSessionId, exp: 1h }`.
   - Sets the standard auth cookies/body for the impersonation token.
   - Writes `AdminAuditLog: "user.impersonate.start"` with full context.
3. While impersonating:
   - Every API request carries the impersonation token. Backend's auth pipeline sees `impersonator` claim and tags every log line and audit entry with both `userId` AND `impersonator`.
   - Frontend shows a **persistent banner**: "You are impersonating Sara Yusupova (started 12m ago). [End] [22m left]" — non-dismissable, accent-red.
   - **Destructive actions are forbidden during impersonation**: cannot delete user data, cannot purchase, cannot change password, cannot change MFA, cannot enable/disable integrations. Enforced by an `@DenyDuringImpersonation()` decorator on the relevant routes.
   - Audit log writes `impersonating: <targetUserId>` on every admin action originating from this session.
4. End conditions (any):
   - Admin clicks "End impersonation" → `POST /admin/impersonation/end`.
   - `expiresAt` reached → token rejected at next request; impersonation session marked ended automatically.
   - Admin's underlying session is revoked → impersonation token also revoked.

**Cannot-be-undone facts:**
- The impersonator field is on every audit/log entry forever.
- A target user can see "Your account was accessed by support staff on YYYY-MM-DD HH:MM, duration N minutes, reason: …" in their security settings (Phase 11b backend, Phase 14 frontend).

### 14.4 Audit log discipline

`AdminAuditLog` is **append-only**:
- A Postgres trigger forbids `UPDATE` and `DELETE` on the table. Even SUPERADMIN cannot edit history.
- 7-year retention. Archived monthly to R2 (separate `audit-archive` bucket) and pruned from Postgres at 2 years.
- Required fields: `adminId`, `action`, `ipAddress`, `userAgent`, `requestId`. Sensitive actions additionally require `reason`.
- `before`/`after` JSON is automatically sanitized — password fields, tokens, and PII are redacted before write. The `@AuditAction()` decorator + an `AuditInterceptor` on the admin module captures these automatically; manual `auditService.log(...)` calls exist for edge cases.

Every write endpoint under `/admin/*` writes exactly one audit row. CI lint rule (Phase 19): every controller method under `admin/*` must either use `@AuditAction(...)` or be marked `@NoAudit('reason')`.

### 14.5 Feature flags (typed, not free-form)

Legacy admin used a `SystemSetting` row with arbitrary JSON for "feature toggles" — anyone could save invalid JSON and silently break a feature. We replace this with **typed flags**:

- Flag keys are a TypeScript union in `@app/types`: `type FeatureFlagKey = 'classScribe' | 'ai.gemini3pro' | 'community.posts' | 'parent.messaging' | ...`. Each entry has a Zod schema for its cohort filter.
- The admin UI generates the form from the union — you cannot save a flag that does not exist in the union.
- Evaluation: backend `FeatureFlagService.isEnabled(key, user)` does the percentage hash + cohort check; result is cached in memory for 60s.
- Kill switches override all gradual rollout to `false`. Used for incident response.
- Phase 11b backend; Phase 17b frontend admin UI.

### 14.6 Performance: no scans of OLTP from the admin UI

The admin dashboard must remain fast at 100k users. Three rules:

1. **DailyMetric pre-aggregation.** A BullMQ scheduled job (`compute-daily-metrics`) runs at 00:30 UTC daily, computes a fixed JSON shape, upserts into `DailyMetric`. The dashboard reads only `DailyMetric`, never scans `User`/`Assignment`/etc.
2. **No live aggregates on heavy tables.** "Top 10 highest-AI-cost users last 7 days" reads from `AiUsageEvent` partial indexes; queries that would scan must be denied at code review.
3. **Streamed CSV exports.** `/admin/exports/users.csv` uses a Postgres cursor + Node `Readable` stream + R2 multipart upload for files >10MB; nothing is buffered in memory.

If a live query is unavoidable, it goes through a **read replica** (when we move past Supabase Pro to Team — not in v1).

### 14.7 GDPR / data-subject rights

Three operations, fully integrated:

- **Export (Article 15 + 20).** `POST /admin/gdpr/users/:id/export` enqueues a BullMQ job that produces a ZIP containing all user data (profile, classrooms, students they created, grades, lesson plans, ai usage, audit log entries about them) as JSON + CSV files, uploads to R2 private bucket, emails the user a signed download URL valid 7 days. Logged in `DataSubjectRequest`.
- **Delete (Article 17).** `POST /admin/gdpr/users/:id/delete` schedules deletion 30 days out (`scheduledFor`). During grace period the user is suspended and can restore via support. After grace period, a BullMQ job hard-deletes; audit log is **kept** but PII fields are nulled out (the deletion itself is auditable). User receives email confirmation.
- **Rectify (Article 16).** Admin updates fields via standard user-edit endpoints; the audit log captures before/after.

### 14.8 Admin UI shape (Phase 17b owns this in detail)

- **Separate route group**: everything lives under `/admin/*` in the same Next.js app. Different layout, different theme tokens (subtle red accent), different middleware enforces permission per route.
- **Command palette** (Cmd/Ctrl-K) is mandatory on every admin page: jump to user by email/id, jump to audit search, fire common actions ("end my impersonation," "drain queue X").
- **Virtualized tables** for any list view; the legacy admin DataTable scrolled poorly past 1k rows.
- **Real-time updates** for ops dashboards via Socket.io `/admin` namespace (queue depth, error rate, active impersonations) — but only ops-style pages subscribe; the rest are TanStack Query refetched on focus.
- **Permission-gated UI**: buttons the current admin lacks permission for are hidden, not disabled-with-tooltip. Disabled-with-tooltip leaks privilege information.
- **Bulk operations** that affect >50 rows enqueue a BullMQ job and show a progress modal; the legacy in-request bulk delete blocked the HTTP thread.

### 14.9 What we deliberately reject for v1

- **Multi-organization admin** (school-as-tenant). Out of scope until first school contract. Permission/role tables are designed so an `orgId` column can be added without rewriting.
- **Federated admin login** (SAML, SSO). Two-person team; not warranted yet.
- **Webhook-out integrations** (PagerDuty, Slack approvals for impersonation). Add when team grows; Phase 20 alerts cover the same ground for now.
- **Approval workflows** ("this destructive action requires two admins"). Useful at scale; today the audit log is enough.

---

## 15. Trade-offs Accepted

### vs. current code (worse in the rebuild)
- **Stack complexity**: 5 deployable processes (web, api, worker, ai, db, redis) instead of 3 (FE proxy, backend, db). More moving parts. The mitigation is that *each* is simpler and independently understood.
- **Initial overhead**: Setting up Turborepo, shared packages, OpenAPI codegen costs the first 2 phases. The current setup has zero overhead. This pays off the first time a contract changes and the FE catches it at compile time.
- **Auth.js + Passport** is two auth libraries. Conceptually simpler than rolling our own; operationally a bit more surface area. A single backend-issued cookie + bearer would have been smaller but loses Auth.js's OAuth ergonomics.
- **Prisma** generates code; debugging the generated SQL is two clicks away (via `prisma.$queryRaw`). Drizzle gives you raw SQL upfront. We accept Prisma's slight performance cost for the DX.
- **BullMQ + Redis** for jobs adds a state store. The current `await gemini_service.x()` in a request handler is simpler — until you have 1k of them at once. We're accepting complexity to dodge a guaranteed scaling cliff.
- **Socket.io over native WS** ships a heavier client library to the browser (~30 KB gz extra). Acceptable price for reconnection + Redis adapter + rooms out of the box.

### vs. ideal architecture (consciously skipped)
- **No event sourcing.** Audit log + soft delete is enough for v1. Event sourcing has a learning curve we don't need.
- **No CQRS.** Read and write models share Prisma tables.
- **No GraphQL.** REST + OpenAPI + TanStack Query covers everything we need; GraphQL costs us more in setup than it earns at this scale.
- **No multi-tenancy** beyond per-user. School-level multi-tenant comes in v2 when there's a school customer.
- **No feature-flag service** (LaunchDarkly etc.); we keep the lightweight `SystemSetting`-based toggles from v1 and graduate later.
- **No service mesh.** Internal service auth is shared-secret; mTLS via 6PN comes only if we add a third internal service.
- **No event bus (Kafka/NATS).** BullMQ on Redis is enough for queued work; if we need pub/sub beyond Socket.io's needs, we add NATS in Phase ∞.

---

## 16. Naming, Style, and Hygiene Conventions

- TypeScript: `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`. No exceptions.
- Files: kebab-case for source files (`grade-book.service.ts`), PascalCase for React components only.
- Database: `snake_case` columns auto-mapped via `@map` to `camelCase` TS fields.
- Date/time: ISO 8601 strings on the wire; `Date` objects in code; never raw timestamps in business logic.
- Money: `Decimal` in DB, `string` on the wire (RFC 8259 says don't trust JSON numbers for money), `Dinero.js` in code if math is needed.
- IDs: `cuid()` everywhere by default; ULIDs only for sortable cases (request IDs, log streams).
- Logs: structured fields, no `console.log` outside `apps/web` client code.
- TODO comments: `// TODO(@owner, JIRA-123): …`. No anonymous TODOs.

---

## 17. What we are *not* building in v1

- Native mobile apps.
- Offline mode.
- Multi-school admin dashboards.
- Payments (Click/Payme/Stripe stubs stay stubs).
- Real-time co-editing of lesson plans.
- Browser push notifications.

Everything in this list is preserved as architectural seams (refresh tokens are mobile-friendly, the API is REST-clean, RBAC has space for org-level, etc.) but does not ship.

---

Next: phase files. Start at [phase-00-monorepo.md](./phase-00-monorepo.md).
