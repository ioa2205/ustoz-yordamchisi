-- Phase 1 — Tenancy foundation (schema + safe backfill).
--
-- Adds the Region / School / Invitation models, scope columns on User, and a
-- nullable `schoolId` on every tenant table; then seeds a default
-- Province -> District -> "Demo School" and backfills every existing row into it.
--
-- `schoolId` is intentionally left NULLABLE in this phase: application code does
-- not stamp it until Phase 3, so a NOT NULL constraint would break every insert
-- (and the test suite). The NOT NULL tightening moves to Phase 3 once writes set
-- schoolId from the request scope. See
-- project-documentation/multi-tenant-platform-plan.md §4, §8.

-- CreateEnum
CREATE TYPE "RegionKind" AS ENUM ('PROVINCE', 'DISTRICT');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Role" ADD VALUE 'SCHOOL_ADMIN';
ALTER TYPE "Role" ADD VALUE 'REGION_ADMIN';
ALTER TYPE "Role" ADD VALUE 'MINISTRY_ADMIN';

-- AlterTable
ALTER TABLE "AiUsageEvent" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "Assignment" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "AssignmentStandard" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "AttendanceRecord" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "CalendarCategory" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "CalendarEvent" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "ClassSession" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "ClassSessionConsent" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "Classroom" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "CommunicationLog" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "Enrollment" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "Grade" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "GradeCategory" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "GradeChangeLog" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "Intervention" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "InterventionNote" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "LearningGoal" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "LearningStandard" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "LessonPlan" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "LibraryFavorite" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "Presentation" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "Quiz" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "Resource" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "RiskScore" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "SessionBookmark" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "SessionSummary" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "StandardMastery" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "StudentNote" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "SyllabusTopic" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "SyllabusUnit" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "TranscriptChunk" ADD COLUMN     "schoolId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "regionId" TEXT,
ADD COLUMN     "schoolId" TEXT;

-- CreateTable
CREATE TABLE "Region" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "RegionKind" NOT NULL,
    "parentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Region_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "School" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "regionId" TEXT NOT NULL,
    "address" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "School_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'TEACHER',
    "tokenHash" TEXT NOT NULL,
    "invitedById" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Region_parentId_idx" ON "Region"("parentId");

-- CreateIndex
CREATE INDEX "Region_kind_idx" ON "Region"("kind");

-- CreateIndex
CREATE UNIQUE INDEX "School_code_key" ON "School"("code");

-- CreateIndex
CREATE INDEX "School_regionId_idx" ON "School"("regionId");

-- CreateIndex
CREATE INDEX "School_deletedAt_idx" ON "School"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_tokenHash_key" ON "Invitation"("tokenHash");

-- CreateIndex
CREATE INDEX "Invitation_schoolId_idx" ON "Invitation"("schoolId");

-- CreateIndex
CREATE INDEX "Invitation_email_idx" ON "Invitation"("email");

-- CreateIndex
CREATE INDEX "AiUsageEvent_schoolId_idx" ON "AiUsageEvent"("schoolId");

-- CreateIndex
CREATE INDEX "Assignment_schoolId_idx" ON "Assignment"("schoolId");

-- CreateIndex
CREATE INDEX "AssignmentStandard_schoolId_idx" ON "AssignmentStandard"("schoolId");

-- CreateIndex
CREATE INDEX "AttendanceRecord_schoolId_idx" ON "AttendanceRecord"("schoolId");

-- CreateIndex
CREATE INDEX "CalendarCategory_schoolId_idx" ON "CalendarCategory"("schoolId");

-- CreateIndex
CREATE INDEX "CalendarEvent_schoolId_idx" ON "CalendarEvent"("schoolId");

-- CreateIndex
CREATE INDEX "ClassSession_schoolId_idx" ON "ClassSession"("schoolId");

-- CreateIndex
CREATE INDEX "ClassSessionConsent_schoolId_idx" ON "ClassSessionConsent"("schoolId");

-- CreateIndex
CREATE INDEX "Classroom_schoolId_idx" ON "Classroom"("schoolId");

-- CreateIndex
CREATE INDEX "CommunicationLog_schoolId_idx" ON "CommunicationLog"("schoolId");

-- CreateIndex
CREATE INDEX "Enrollment_schoolId_idx" ON "Enrollment"("schoolId");

-- CreateIndex
CREATE INDEX "Grade_schoolId_idx" ON "Grade"("schoolId");

-- CreateIndex
CREATE INDEX "GradeCategory_schoolId_idx" ON "GradeCategory"("schoolId");

-- CreateIndex
CREATE INDEX "GradeChangeLog_schoolId_idx" ON "GradeChangeLog"("schoolId");

-- CreateIndex
CREATE INDEX "Intervention_schoolId_idx" ON "Intervention"("schoolId");

-- CreateIndex
CREATE INDEX "InterventionNote_schoolId_idx" ON "InterventionNote"("schoolId");

-- CreateIndex
CREATE INDEX "LearningGoal_schoolId_idx" ON "LearningGoal"("schoolId");

-- CreateIndex
CREATE INDEX "LearningStandard_schoolId_idx" ON "LearningStandard"("schoolId");

-- CreateIndex
CREATE INDEX "LessonPlan_schoolId_idx" ON "LessonPlan"("schoolId");

-- CreateIndex
CREATE INDEX "LibraryFavorite_schoolId_idx" ON "LibraryFavorite"("schoolId");

-- CreateIndex
CREATE INDEX "Presentation_schoolId_idx" ON "Presentation"("schoolId");

-- CreateIndex
CREATE INDEX "Quiz_schoolId_idx" ON "Quiz"("schoolId");

-- CreateIndex
CREATE INDEX "Resource_schoolId_idx" ON "Resource"("schoolId");

-- CreateIndex
CREATE INDEX "RiskScore_schoolId_idx" ON "RiskScore"("schoolId");

-- CreateIndex
CREATE INDEX "SessionBookmark_schoolId_idx" ON "SessionBookmark"("schoolId");

-- CreateIndex
CREATE INDEX "SessionSummary_schoolId_idx" ON "SessionSummary"("schoolId");

-- CreateIndex
CREATE INDEX "StandardMastery_schoolId_idx" ON "StandardMastery"("schoolId");

-- CreateIndex
CREATE INDEX "Student_schoolId_idx" ON "Student"("schoolId");

-- CreateIndex
CREATE INDEX "StudentNote_schoolId_idx" ON "StudentNote"("schoolId");

-- CreateIndex
CREATE INDEX "SyllabusTopic_schoolId_idx" ON "SyllabusTopic"("schoolId");

-- CreateIndex
CREATE INDEX "SyllabusUnit_schoolId_idx" ON "SyllabusUnit"("schoolId");

-- CreateIndex
CREATE INDEX "TranscriptChunk_schoolId_idx" ON "TranscriptChunk"("schoolId");

-- CreateIndex
CREATE INDEX "User_schoolId_idx" ON "User"("schoolId");

-- CreateIndex
CREATE INDEX "User_regionId_idx" ON "User"("regionId");

-- AddForeignKey
ALTER TABLE "Region" ADD CONSTRAINT "Region_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Region"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "School" ADD CONSTRAINT "School_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Classroom" ADD CONSTRAINT "Classroom_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ─────────────────────────────────────────────────────────────────────────────
-- Phase 1 data: seed the Demo School and backfill existing rows into it.
-- Fixed ids keep this reproducible across fresh / copy / production databases.
-- All steps are idempotent (ON CONFLICT / WHERE schoolId IS NULL).
-- ─────────────────────────────────────────────────────────────────────────────

-- Default region pair (Province -> District) that houses the Demo School.
INSERT INTO "Region" ("id", "name", "kind", "parentId", "createdAt", "updatedAt")
VALUES ('demo_region_province', 'Demo Province', 'PROVINCE', NULL, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "Region" ("id", "name", "kind", "parentId", "createdAt", "updatedAt")
VALUES ('demo_region_district', 'Demo District', 'DISTRICT', 'demo_region_province', NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- The Demo School every pre-tenancy row is parked in.
INSERT INTO "School" ("id", "name", "code", "regionId", "isActive", "createdAt", "updatedAt")
VALUES ('demo_school_default', 'Demo School', 'DEMO-SCHOOL', 'demo_region_district', true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- Backfill every tenant table's schoolId to the Demo School (denormalized per §4.4).
UPDATE "Classroom"           SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "SyllabusUnit"        SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "SyllabusTopic"       SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "Student"             SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "Enrollment"          SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "GradeCategory"       SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "Assignment"          SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "Grade"               SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "GradeChangeLog"      SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "AttendanceRecord"    SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "StudentNote"         SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "CommunicationLog"    SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "LearningStandard"    SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "AssignmentStandard"  SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "StandardMastery"     SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "RiskScore"           SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "Intervention"        SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "InterventionNote"    SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "LearningGoal"        SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "LessonPlan"          SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "Resource"            SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "Presentation"        SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "Quiz"                SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "LibraryFavorite"     SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "CalendarCategory"    SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "CalendarEvent"       SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "ClassSession"        SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "ClassSessionConsent" SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "TranscriptChunk"     SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "SessionBookmark"     SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "SessionSummary"      SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;
UPDATE "AiUsageEvent"        SET "schoolId" = 'demo_school_default' WHERE "schoolId" IS NULL;

-- Existing teachers and students join the Demo School; global admins stay null.
UPDATE "User" SET "schoolId" = 'demo_school_default'
WHERE "role" IN ('TEACHER', 'STUDENT') AND "schoolId" IS NULL;
