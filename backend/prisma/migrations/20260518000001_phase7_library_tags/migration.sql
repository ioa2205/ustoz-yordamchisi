-- Phase 7: tags arrays + deletedAt indexes on the four content tables.

ALTER TABLE "LessonPlan"   ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Resource"     ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Presentation" ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Quiz"         ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE INDEX "LessonPlan_ownerId_deletedAt_idx"   ON "LessonPlan"  ("ownerId", "deletedAt");
CREATE INDEX "Resource_ownerId_deletedAt_idx"     ON "Resource"    ("ownerId", "deletedAt");
CREATE INDEX "Presentation_ownerId_deletedAt_idx" ON "Presentation"("ownerId", "deletedAt");
CREATE INDEX "Quiz_ownerId_deletedAt_idx"         ON "Quiz"        ("ownerId", "deletedAt");
